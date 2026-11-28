// Заготовка под отслеживание кликов для Google Ads.
// Сейчас код Google НЕ подключён: функция ничего не отправляет.
//
// Как подключить позже:
// 1. Вставьте в <head> каждой страницы фрагмент gtag.js с вашим ID:
//      <script async src="https://www.googletagmanager.com/gtag/js?id=AW-XXXXXXXXXX"></script>
//      <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','AW-XXXXXXXXXX');</script>
// 2. Впишите в CONVERSIONS ниже метки конверсий (AW-XXXXXXXXXX/label) для каждого типа.
//
// Типы задаются атрибутами в разметке: data-track="call|viber|whatsapp|telegram|form",
// а data-loc показывает место (hero, ocinka, final, footer, dock, header, form).
// Клики по ссылкам ловятся автоматически; «form» вызывается из form.js
// через window.ikoniTrack('form', ...) только после успешной отправки заявки.
(function () {
  var CONVERSIONS = {
    call: '',      // например 'AW-XXXXXXXXXX/AbC-dEfGhIjK'
    viber: '',
    whatsapp: '',
    telegram: '',
    form: ''
  };

  function track(type, loc) {
    // Сюда позже добавится вызов gtag:
    // if (typeof gtag === 'function' && CONVERSIONS[type]) {
    //   gtag('event', 'conversion', { send_to: CONVERSIONS[type] });
    // }
    // gtag('event', 'contact_click', { method: type, location: loc });
    void CONVERSIONS; void type; void loc;
  }
  window.ikoniTrack = track;

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('a[data-track]') : null;
    if (el) track(el.getAttribute('data-track'), el.getAttribute('data-loc'));
  });
})();
