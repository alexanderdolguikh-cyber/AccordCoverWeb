# AccordCover

Онлайн-сервіс для підготовки MP3-музики з обкладинками під штатну магнітолу **Honda Accord 9 (2013–2017)** для відтворення з USB-флешки.

Уся обробка MP3, обкладинок, папок та ZIP-архівів відбувається **100% локально у браузері користувача** (аудіофайли нікуди не завантажуються). Серверна частина складається лише з двох легких Cloudflare Pages Functions (`/api/cover-search` і `/api/cover-image`) для пошуку відсутніх обкладинок без CORS-обмежень.

---

## Перевірені вимоги магнітоли Honda Accord 9

- **ID3-контейнер:** суворо **`ID3v2.3.0`** (`flags = 0x00`, без Unsynchronisation), текстові фрейми у `UTF-16LE` з BOM, повне видалення старих `ID3v2.4`, `ID3v1` (`TAG` / `TAG+`) та `APEv2`.
- **Обкладинка (`APIC`):** лише одне зображення (`image/jpeg`), перекодоване в **Baseline JPEG (`SOF0`)** без `EXIF`/`ICC`, квадрат `1:1`:
  - **`2013–2015 (8" i-MID)`** *(за замовчуванням)*: `300×300 px`, до `100 КБ`, `APIC type = 0x02`.
  - **`2016–2017 (7" i-MID)`**: `500×500 px`, до `120 КБ`, `APIC type = 0x03`.
- **Імена файлів та USB:** безпечне скорочення імен до **≤ 60 символів** (включно з `.mp3`, у межах ліміту Accord 64 символи); флешка має бути відформатована у **FAT32**.

---

## Можливості

- Завантаження окремого `.mp3`, кількох треків, цілої папки з підпапками (drag-and-drop або вибір папки) або `.zip`-архіву.
- Збереження існуючої обкладинки з автоконвертацією до `Baseline JPEG` (або пропуск перетискання, якщо вона вже відповідає профілю).
- Автоматичний пошук відсутніх обкладинок каскадом **iTunes → Deezer → MusicBrainz / Cover Art Archive** з кешуванням у сесії та ручним підбором.
- Автоочищення URL-спаму в тегах, екранованих апострофів (`\'`) та переплутаних полів `Artist`/`Title`.
- Експорт у форматі джерела: один `.mp3`, `.zip`-архів або прямий запис у вибрану папку / USB-флешку (Chrome / Edge / Opera).
- Двомовний інтерфейс (**UA / EN**) і підтримка роздільних посилань донату для `UA` та `EN`.

---

## Локальний запуск

```bash
npm install
npm run dev
```

*(У Windows PowerShell використовуйте `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build` або відкрийте командний рядок `cmd`.)*

Перевірка тестів та продакшн-збірки:

```bash
npm test
npm run build
```

### Підключення донатів пізніше

Кнопка донату автоматично з’явиться на сайті, щойно задасте змінні середовища (локально у `.env` або в налаштуваннях **Cloudflare Pages**):

- `VITE_DONATE_URL_UK` — посилання для української версії (наприклад, Конверт Приват24).
- `VITE_DONATE_URL_EN` — посилання для англійської версії (наприклад, `https://donatello.to/oleksandrdolgykh`).
- `VITE_DONATE_URL` — опційне єдине посилання, якщо мова не розділяється.

---

## Безкоштовний деплой на Cloudflare Pages ($0/міс)

1. Створіть порожній репозиторій на GitHub (наприклад, `AccordCoverWeb`) і відправте туди локальний `main`:
   ```bash
   git remote add origin https://github.com/<ваш-логін>/AccordCoverWeb.git
   git push -u origin main
   ```
   *(Файл `.gitignore` уже виключає `*.mp3`, `*.zip`, `MiyZvuk/`, `node_modules/`, `dist/`, `.wrangler/`, `.env`.)*
2. Відкрийте [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Оберіть репозиторій `AccordCoverWeb` і вкажіть:
   - **Framework preset:** `Vite` (або `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Натисніть **Save and Deploy**. Фронтенд роздається з безлімітним трафіком, а папка `functions/` автоматично розгортає `/api/cover-search`, `/api/cover-image` і `/api/health` на безкоштовному тарифі Cloudflare Workers (100 000 запитів/добу).
5. Пізніше, коли створите посилання донатів, додайте `VITE_DONATE_URL_UK` та `VITE_DONATE_URL_EN` у **Settings → Environment variables (Production)** і натисніть **Retry deployment**.
