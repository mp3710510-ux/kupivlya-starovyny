# Превью на GitHub Pages

Эта копия сайта выложена на GitHub Pages только для предварительного просмотра:
https://mp3710510-ux.github.io/ikoni-pro-b/ (вариант Б).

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
