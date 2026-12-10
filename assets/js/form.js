// Форма «Безкоштовна оцінка» / «Бесплатная оценка».
//
// FORM_ENDPOINT: сюда потом вставится ссылка на веб-приложение Google Apps Script
// (вида https://script.google.com/macros/s/XXXXXXXX/exec), которое перешлёт заявку в Telegram-бота.
// Если строку очистить, форма ничего не отправляет и показывает сообщение «скоро заработает».
//
// Формат запроса: POST, тело JSON (Content-Type text/plain, чтобы Apps Script принял без CORS-preflight):
// { name, phone, message, page, lang, company, files: [{ name, type, data: "<base64 без префикса>" }] }
// Ответ: {"ok":true} или {"ok":false,"error":"..."}. Сам скрипт лежит в C:\Users\zmnat\ikoni-pro-bot\Code.gs.
// Обычно фото уменьшены до 1280 px и type = "image/jpeg". Если браузер не смог открыть файл
// (HEIC/HEIF с iPhone и т. п.), он уходит как есть: с исходным именем и типом (например "image/heic").
//
// Прогресс. Настоящий прогресс загрузки здесь получить нельзя: подписка на xhr.upload (и потоковое тело
// fetch) заставляет браузер слать CORS-preflight (OPTIONS), а Apps Script на него не отвечает — запрос
// падает. Поэтому: подготовка фото — реальный счётчик обработанных файлов; загрузка — оценка по размеру
// данных (полоска не доходит до 100%, пока скрипт не ответил); «Дякуємо!» — только после ответа {ok:true}.
var FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyT30AaWiT_sAcSNl8WPBxiTE1lOmr2bZ_skKLiQI0MNOYlYZ6JIe1HLMH-I03lxKNVHg/exec';

(function () {
  var form = document.getElementById('est-form');
  if (!form) return;

  var MAX_FILES = 10;
  var MAX_BYTES = 20 * 1024 * 1024;  // исходный файл до сжатия
  var MAX_SIDE = 1280;
  var QUALITY = 0.75;
  var TIMEOUT_MS = 120000;           // дольше ждать ответа скрипта нет смысла
  var MIN_FILL_MS = 3000;            // быстрее человек форму не заполнит

  var lang = document.documentElement.lang === 'ru' ? 'ru' : 'uk';
  var L = {
    uk: {
      phone: 'Вкажіть номер у форматі +380 XX XXX XX XX',
      tooMany: 'Можна додати не більше 10 фото. Зайві файли не додано.',
      notImage: function (n) { return 'Файл «' + n + '» не є зображенням. Додайте фото у форматі JPG, PNG, HEIC тощо.'; },
      tooBig: function (n) { return 'Файл «' + n + '» завеликий (понад 20 МБ).'; },
      broken: function (n) { return 'Не вдалося прочитати фото «' + n + '». Спробуйте інший файл.'; },
      remove: 'Видалити фото',
      sending: 'Надсилаємо…',
      preparing: 'Готуємо фото…',
      uploading: 'Завантажуємо фото…',
      ok: 'Дякуємо! Заявку отримано, ми зв’яжемося з вами.',
      err: 'Помилка, спробуйте ще раз або напишіть у месенджер.',
      soon: 'Форма скоро запрацює. Поки що надішліть фото у Viber, WhatsApp або Telegram.'
    },
    ru: {
      phone: 'Укажите номер в формате +380 XX XXX XX XX',
      tooMany: 'Можно добавить не больше 10 фото. Лишние файлы не добавлены.',
      notImage: function (n) { return 'Файл «' + n + '» не является изображением. Добавьте фото в формате JPG, PNG, HEIC и т. п.'; },
      tooBig: function (n) { return 'Файл «' + n + '» слишком большой (больше 20 МБ).'; },
      broken: function (n) { return 'Не удалось прочитать фото «' + n + '». Попробуйте другой файл.'; },
      remove: 'Удалить фото',
      sending: 'Отправляем…',
      preparing: 'Готовим фото…',
      uploading: 'Загружаем фото…',
      ok: 'Спасибо! Заявка получена, мы свяжемся с вами.',
      err: 'Ошибка, попробуйте ещё раз или напишите в мессенджер.',
      soon: 'Форма скоро заработает. Пока что отправьте фото в Viber, WhatsApp или Telegram.'
    }
  }[lang];

  var phone = form.querySelector('#f-phone');
  var phoneErr = form.querySelector('#f-phone-err');
  var fileInput = form.querySelector('#f-photos');
  var drop = form.querySelector('.drop');
  var list = form.querySelector('.previews');
  var photoErr = form.querySelector('#f-photos-err');
  var status = form.querySelector('.form-status');
  var submitBtn = form.querySelector('.btn-submit');
  var submitText = submitBtn.textContent;
  var startedAt = Date.now();
  var files = []; // { file, url }

  // ---------- прогрев: будим Apps Script заранее, пока человек заполняет форму ----------
  // Лёгкий GET на тот же /exec (doGet отвечает {ok:true} и ничего не шлёт в Telegram). Один раз за визит.
  var warmed = false;
  function warmUp() {
    if (warmed || !FORM_ENDPOINT || !window.fetch) return;
    warmed = true;
    try { fetch(FORM_ENDPOINT, { method: 'GET', mode: 'no-cors', cache: 'no-store' }).catch(function () {}); } catch (e) {}
  }

  // ---------- телефон: маска +380 XX XXX XX XX ----------
  function digitsOf(v) {
    var d = v.replace(/\D/g, '');
    if (d.indexOf('380') === 0) d = d.slice(3);
    else if (d.indexOf('80') === 0 && d.length > 9) d = d.slice(2);
    else if (d.indexOf('0') === 0) d = d.slice(1);
    return d.slice(0, 9);
  }
  function formatPhone(d) {
    var out = '+380';
    if (d.length) out += ' ' + d.slice(0, 2);
    if (d.length > 2) out += ' ' + d.slice(2, 5);
    if (d.length > 5) out += ' ' + d.slice(5, 7);
    if (d.length > 7) out += ' ' + d.slice(7, 9);
    return out;
  }
  function phoneValid() { return digitsOf(phone.value).length === 9; }
  function showPhoneErr(on) {
    phoneErr.hidden = !on;
    phoneErr.textContent = on ? L.phone : '';
    phone.setAttribute('aria-invalid', on ? 'true' : 'false');
  }
  phone.addEventListener('focus', function () { warmUp(); if (!phone.value) phone.value = '+380 '; });
  phone.addEventListener('blur', function () {
    if (digitsOf(phone.value).length === 0) { phone.value = ''; return; }
    if (!phoneValid()) showPhoneErr(true);
  });
  phone.addEventListener('input', function () {
    var d = digitsOf(phone.value);
    phone.value = d.length ? formatPhone(d) : '+380 ';
    if (phoneValid()) showPhoneErr(false);
  });

  // ---------- фото ----------
  function setPhotoErr(msgs) {
    photoErr.hidden = !msgs.length;
    photoErr.textContent = msgs.join(' ');
  }
  function render() {
    list.innerHTML = '';
    files.forEach(function (it, i) {
      var li = document.createElement('li');
      var img = document.createElement('img');
      // браузер не умеет показать файл (например, HEIC с iPhone в Chrome): иконка файла с именем
      function placeholder() {
        var ph = document.createElement('div');
        ph.className = 'file-ph';
        ph.innerHTML = '<i class="far fa-file-image" aria-hidden="true"></i>';
        var nm = document.createElement('span');
        nm.textContent = it.file.name;
        ph.appendChild(nm);
        ph.title = it.file.name;
        return ph;
      }
      if (it.noPreview) img = placeholder();
      else {
        img.onerror = function () { it.noPreview = true; if (img.parentNode) li.replaceChild(placeholder(), img); };
        img.src = it.url; img.alt = it.file.name;
      }
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = '×';
      b.setAttribute('aria-label', L.remove + ': ' + it.file.name);
      b.addEventListener('click', function () {
        URL.revokeObjectURL(it.url);
        files.splice(i, 1);
        setPhotoErr([]);
        render();
        fileInput.focus();
      });
      li.appendChild(img); li.appendChild(b);
      list.appendChild(li);
    });
  }
  function addFiles(fileList) {
    var errs = [];
    var arr = Array.prototype.slice.call(fileList);
    for (var i = 0; i < arr.length; i++) {
      var f = arr[i];
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(f.name)) { errs.push(L.notImage(f.name)); continue; }
      if (f.size > MAX_BYTES) { errs.push(L.tooBig(f.name)); continue; }
      if (files.length >= MAX_FILES) { errs.push(L.tooMany); break; }
      files.push({ file: f, url: URL.createObjectURL(f) });
    }
    setPhotoErr(errs);
    render();
  }
  fileInput.addEventListener('change', function () { warmUp(); addFiles(fileInput.files); fileInput.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (e) { warmUp(); if (e.dataTransfer) addFiles(e.dataTransfer.files); });

  // уменьшение до MAX_SIDE по длинной стороне, JPEG QUALITY -> base64 без префикса
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var k = Math.min(1, MAX_SIDE / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve({ name: file.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', data: c.toDataURL('image/jpeg', QUALITY).split(',')[1] });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(L.broken(file.name))); };
      img.src = url;
    });
  }

  // файл, который браузер не может открыть для сжатия (HEIC/HEIF и т. п.), отправляем как есть
  function guessType(name) {
    if (/\.heic$/i.test(name)) return 'image/heic';
    if (/\.heif$/i.test(name)) return 'image/heif';
    return 'application/octet-stream';
  }
  function readRaw(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve({ name: file.name, type: file.type || guessType(file.name), data: String(r.result).split(',')[1] }); };
      r.onerror = function () { reject(new Error(L.broken(file.name))); };
      r.readAsDataURL(file);
    });
  }
  function prepare(file) {
    return shrink(file).catch(function () { return readRaw(file); });
  }

  // ---------- состояния ----------
  function messengers() {
    var src = form.querySelectorAll('.form-note a');
    var row = document.createElement('div');
    row.className = 'btn-row';
    Array.prototype.forEach.call(src, function (a) {
      var kind = a.getAttribute('data-track');
      var b = a.cloneNode(false);
      b.className = 'btn btn-' + kind;
      b.innerHTML = '<i class="' + (kind === 'telegram' ? 'fab fa-telegram-plane' : 'fab fa-' + kind) + '" aria-hidden="true"></i><span>' + a.textContent + '</span>';
      row.appendChild(b);
    });
    return row;
  }
  function setStatus(kind, text, withButtons) {
    status.hidden = false;
    status.removeAttribute('aria-busy');
    status.className = 'form-status' + (kind ? ' is-' + kind : '');
    status.textContent = text;
    if (withButtons) status.appendChild(messengers());
  }

  // Статус с полоской: label — текст, pct — 0..100 (null — полоски нет), showPct — дописать «45%».
  var bar = null;
  function setProgress(label, pct, showPct) {
    if (!bar) {
      status.hidden = false;
      status.className = 'form-status is-progress';
      status.setAttribute('aria-busy', 'true');
      status.textContent = '';
      bar = {
        text: document.createElement('span'),
        track: document.createElement('div'),
        fill: document.createElement('div')
      };
      bar.text.className = 'progress-label';
      bar.track.className = 'progress';
      bar.track.setAttribute('role', 'progressbar');
      bar.track.setAttribute('aria-valuemin', '0');
      bar.track.setAttribute('aria-valuemax', '100');
      bar.fill.className = 'progress-fill';
      bar.track.appendChild(bar.fill);
      status.appendChild(bar.text);
      status.appendChild(bar.track);
    }
    var p = pct === null ? null : Math.max(0, Math.min(100, Math.round(pct)));
    bar.text.textContent = label + (showPct && p !== null ? ' ' + p + '%' : '');
    bar.track.hidden = p === null;
    if (p !== null) {
      bar.fill.style.width = p + '%';
      bar.track.setAttribute('aria-valuenow', String(p));
    }
  }
  function dropProgress() { bar = null; }

  var sending = false;
  function busy(on) {
    sending = on;
    submitBtn.disabled = on;
    submitBtn.textContent = on ? L.sending : submitText;
  }
  function done() {
    form.reset();
    files.forEach(function (it) { URL.revokeObjectURL(it.url); });
    files = []; render();
    dropProgress();
    setStatus('ok', L.ok);
    if (window.ikoniTrack) window.ikoniTrack('form', form.getAttribute('data-loc'));
  }
  function fail() {
    busy(false);
    dropProgress();
    setStatus('err', L.err, true);
  }

  // Фото готовим по одному (меньше памяти на телефоне) и показываем, сколько готово.
  function prepareAll(list, onStep) {
    var out = [];
    var chain = Promise.resolve();
    list.forEach(function (it, i) {
      chain = chain.then(function () { return prepare(it.file); })
        .then(function (r) { out.push(r); onStep(i + 1, list.length); });
    });
    return chain.then(function () { return out; });
  }

  // POST без подписки на xhr.upload (иначе браузер шлёт preflight, а Apps Script его не принимает).
  function send(body) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('POST', FORM_ENDPOINT);
      x.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');
      x.timeout = TIMEOUT_MS;
      x.onload = function () {
        var res = null;
        try { res = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300 && res && res.ok === true) resolve();
        else reject(new Error(res && res.error ? res.error : 'HTTP ' + x.status));
      };
      x.onerror = function () { reject(new Error('network')); };
      x.ontimeout = function () { reject(new Error('timeout')); };
      x.send(body);
    });
  }

  // Оценка хода загрузки по объёму данных: ~150 КБ/с плюс время скрипта на отправку в Telegram.
  // До 80% полоска идёт равномерно, дальше замедляется и стоит на 95%, пока не придёт ответ.
  function estimate(bytes, count) {
    var sec = 2.5 + bytes / 150000 + 0.3 * count;
    var t0 = Date.now();
    return function () {
      var x = (Date.now() - t0) / 1000 / sec;
      return x < 0.8 ? x * 100 : 80 + 15 * (1 - Math.exp(-(x - 0.8) * 3));
    };
  }

  // ---------- отправка ----------
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    status.hidden = true;
    if (!phoneValid()) { showPhoneErr(true); phone.focus(); return; }

    // невидимая защита от спама: ловушка заполнена или форму «заполнили» слишком быстро
    var trap = form.querySelector('input[name="company"]');
    if ((trap && trap.value) || Date.now() - startedAt < MIN_FILL_MS) { setStatus('ok', L.ok); return; }

    if (!FORM_ENDPOINT) { setStatus('', L.soon, true); return; }

    busy(true);
    warmUp();
    var withPhotos = files.length > 0;
    dropProgress();
    if (withPhotos) setProgress(L.preparing, 0, false);
    else setProgress(L.sending, null, false);

    var timer = null;
    prepareAll(files, function (n, total) { setProgress(L.preparing, n / total * 100, false); })
      .then(function (photos) {
        var body = JSON.stringify({
          name: form.elements.name.value.trim(),
          phone: '+380' + digitsOf(phone.value),
          message: form.elements.message.value.trim(),
          page: location.href,
          lang: lang,
          company: trap ? trap.value : '',
          files: photos
        });
        if (withPhotos) {
          var progress = estimate(body.length, photos.length);
          setProgress(L.uploading, 0, true);
          timer = setInterval(function () { setProgress(L.uploading, progress(), true); }, 200);
        }
        return send(body);
      })
      .then(function () {
        clearInterval(timer);
        if (withPhotos) setProgress(L.uploading, 100, true);
        busy(false);
        done();
      })
      .catch(function () { clearInterval(timer); fail(); });
  });
})();
