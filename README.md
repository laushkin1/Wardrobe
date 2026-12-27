# Wardrobe Studio

Личный гардероб с каталогом вещей и конструктором образов. Приложение запускается локально или работает как статический сайт GitHub Pages.

## Версия для GitHub Pages

Публичная сборка берёт каталог и сохранённые образы из `data/pages.json`, а фотографии из `public/studio`. Новые образы, правки карточек и черновик сохраняются отдельно в браузере каждого устройства.

- `npm run export:pages` обновляет снимок каталога и образов из локального `data/state.json`.
- `npm run build:pages` собирает готовый сайт в `pages-dist`. В сборку входят данные каталога и студийные изображения. Папка `Clothing`, исходные фотографии и журнал импорта остаются локально.
- Для публикации в **Settings → Pages → Source** выберите **GitHub Actions**. Рабочий процесс `.github/workflows/pages.yml` обновляет сайт при отправке изменений в ветку `github-pages`. Если для окружения `github-pages` уже настроено ограничение по веткам, разрешите развертывать сайт из этой ветки.

Чтобы обновить каталог на сайте после локального импорта, запустите экспорт и добавьте в коммит `data/pages.json` и новые студийные фото. Локальные правки в браузерах применяются поверх опубликованного каталога.

## Локальный запуск

В папке проекта выполните `npm start` и откройте [гардероб](http://127.0.0.1:4173). Нужен Node.js 18 или новее. Если порт занят, можно запустить `PORT=4180 npm start` и открыть приложение на порту 4180.

## Доступ с телефона

Запустите `npm run phone` и подключите компьютер и телефон к одной доверенной частной сети Wi-Fi. На компьютере откройте **С телефона** в подвале сайта и перенесите ссылку в браузер телефона. Если адрес ещё не появился, нажмите **Проверить сеть**. Гардероб должен оставаться запущенным на компьютере. После перезапуска приложения раздел покажет новую ссылку.

## Как добавить вещи

1. Скопируйте снимки в `Clothing` или во вложенную папку. Поддерживаются JPEG, PNG, WebP, GIF и AVIF, а на macOS также HEIC, TIFF и BMP.
2. Откройте **Импорт вещей** кнопкой загрузки в шапке. Если раздел уже открыт, нажмите **Проверить папку**.
3. Отметьте файлы одной вещи по названиям. Выберите **Новая вещь** или **К существующей** и подтвердите добавление.

Вкладка показывает названия новых и учтённых файлов. Если один исходный снимок использован для нескольких карточек, журнал показывает ссылки на все эти карточки в одной строке. Совпадающие файлы определяются по содержимому, поэтому переименование и перенос в подпапку не требуют повторного импорта.

## Хранение данных

Добавленные партии записаны в `data/seed.json`. Изменения карточек, сохранённые образы и журнал импорта находятся в `data/state.json`. Исходные снимки хранятся локально в `Clothing`, копии новых снимков в `data/media`. Черновик образа сохраняется в браузере.

## Фотографии и цены

Каталог, галереи и образы используют студийные изображения ImageGen. Приблизительные ракурсы подписаны. Если есть два ракурса, любой из них можно выбрать обложкой через редактирование карточки. До добавления студийного изображения карточка показывает иконку.

Каталог показывает цены в евро. Опубликованные цены пересчитаны по справочным курсам 24–26 декабря 2026 года. [ЕЦБ](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html), [Национальный банк Грузии](https://nbg.gov.ge/en/monetary-policy/currency), [Национальный банк Сербии](https://webappcenter.nbs.rs/ExchangeRateWebApp/ExchangeRate/CurrentMiddleRate), [Ощадбанк, данные НБУ](https://www.oschadbank.ua/currency-rate)

Студийные изображения созданы во встроенном ImageGen. [Файлы изображений](public/studio)

```text
Front: Create one professional studio packshot of the garment in reference image 1, freshly pressed and displayed as new. Preserve its exact observed color, shape, fabric, closures, pockets, stitching, and any original print or embroidery. Single product centered in a vertical 4:5 portrait frame; show the entire product with a margin on every side. Smooth warm light-ivory matte background near #eeebe3 and consistent diffused studio lighting with a soft natural shadow.
Second angle: Create one professional studio product photograph, as new and freshly pressed, for the secondary angle of the exact garment shown in the reference. Match actual construction, silhouette, colors and any confirmed graphic placement. Use the same full-product 4:5 framing and soft studio setup.
Accessories: Recreate the specified item as one photorealistic 4:5 studio packshot from the reference photographs. Preserve its proportions, link pattern, trim, and hardware. Center the complete item in frame on a matte warm ivory background near #efebe4 with a soft contact shadow. Generate each accessory from a shared source separately.
Zara jeans: Render matte near-black washed denim with charcoal grayscale highlights and black/neutral-gray stitching, no blue or indigo tint at all.
Hero: Horizontal 3:2 fashion brand editorial photograph, overhead flat-lay with three user garments. Gray tailored blazer prominently angled in foreground on left/center, crisp white shirt arranged underneath upper middle with collar showing, and the same black Zara straight-leg jeans arranged on right. Olive-taupe fine canvas background with soft natural studio light and shadow.
```
