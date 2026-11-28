# Превью на GitHub Pages

Сайт хранится в приватном репозитории `mp3710510-ux/ikoni-pro-b` (бывший «вариант Б»; вариант А удалён).
GitHub Pages сейчас **выключен**, адрес https://mp3710510-ux.github.io/ikoni-pro-b/ не открывается.
Локально сайт открывается двойным кликом по `index.html`.

## Что изменено только для превью

1. **noindex.** Во все 6 HTML-страниц (`index.html`, `pokupka-ikon.html`, `pokupka-serebra.html` в корне и в `ru/`) в `<head>` добавлена строка:

   ```html
   <meta name="robots" content="noindex, nofollow">
   ```

2. **robots.txt** запрещает индексацию всего сайта:

   ```
   User-agent: *
   Disallow: /
   ```

3. **.nojekyll**: пустой служебный файл для GitHub Pages, на самом сайте не нужен.

`canonical`, `hreflang`, `og:url` и `sitemap.xml` уже указывают на `https://ikoni.pro`, их менять не нужно.

## Что вернуть при запуске на ikoni.pro

1. Удалить из всех 6 HTML-страниц строку `<meta name="robots" content="noindex, nofollow">`.
2. Вернуть `robots.txt`:

   ```
   User-agent: *
   Allow: /

   Sitemap: https://ikoni.pro/sitemap.xml
   ```

3. Файлы `.nojekyll`, `.gitignore` и этот `PREVIEW.md` на хостинг можно не загружать.

## Запуск на домене

Когда будет куплен домен:

1. **Сделать репозиторий публичным** (бесплатный GitHub Pages работает только с публичными репозиториями):

   ```
   gh repo edit mp3710510-ux/ikoni-pro-b --visibility public --accept-visibility-change-consequences
   ```

2. **Включить GitHub Pages** из ветки `main`, корень `/`:

   ```
   gh api -X POST repos/mp3710510-ux/ikoni-pro-b/pages -f "source[branch]=main" -f "source[path]=/"
   ```

3. **Подключить домен.** Добавить в корень репозитория файл `CNAME` с одной строкой: доменом (например `ikoni.pro`). У регистратора настроить DNS:
   - для `ikoni.pro`: четыре записи `A` на `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`;
   - для `www.ikoni.pro`: запись `CNAME` на `mp3710510-ux.github.io`.

   Адреса сверить с актуальной справкой GitHub Pages на момент запуска. Затем в настройках репозитория (Settings → Pages) дождаться проверки домена и включить **Enforce HTTPS**.

4. **Открыть для поисковиков:** убрать `noindex` со всех 6 страниц и вернуть нормальный `robots.txt` со ссылкой на `sitemap.xml` (см. раздел выше).

5. **Проверить адреса под итоговый домен** (если домен окажется не `ikoni.pro` или с `www`): `canonical`, `hreflang` (uk, ru, x-default), `og:url`, `og:image` на всех 6 страницах, все адреса в `sitemap.xml` и строку `Sitemap:` в `robots.txt`.

6. **Google Search Console:** добавить сайт (удобнее как ресурс-домен с подтверждением через DNS), отправить `sitemap.xml`, проверить, что страницы на обоих языках индексируются.
