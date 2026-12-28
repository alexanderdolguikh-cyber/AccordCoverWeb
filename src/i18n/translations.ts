export type Language = 'uk' | 'en';

export interface Translations {
  metaTitle: string;
  header: {
    subtitle: string;
    donateLabel: string;
    donateShortLabel: string;
    toggleFestive: string;
  };
  dropzone: {
    title: string;
    subtitlePrefix: string;
    subtitleSuffix: string;
    chooseFiles: string;
    chooseFolder: string;
    badgeLocal: string;
    profileHeading: string;
    sizeRule: (sizePx: number, maxKb: number) => string;
    safeFilenamesTitle: string;
    safeFilenamesDesc: string;
    autoFillAlbumTitle: string;
    autoFillAlbumDesc: string;
    defaultCoverFallbackTitle: string;
    defaultCoverFallbackDesc: string;
    presets: {
      'accord-2013-verified': {
        label: string;
        subtitle: string;
      };
      'accord-2016-display': {
        label: string;
        subtitle: string;
      };
    };
  };
  notices: {
    emptyFolderOrFiles: string;
    emptyDroppedFolder: string;
    folderReadFailed: (message?: string) => string;
    noMp3Found: string;
    zipCreateFailed: string;
  };
  progress: {
    readingFiles: string;
    readingItem: (path: string) => string;
    analyzingItem: (path: string) => string;
    searchingMissing: string;
    searchingItem: (current: number, total: number, title: string) => string;
    processingItem: (current: number, total: number, title: string) => string;
    zipping: string;
    savingFolder: (current: number, total: number, path: string) => string;
  };
  workspace: {
    tracksCount: string;
    withCover: string;
    missingCover: string;
    skippedNonMp3: string;
    clear: string;
    processAll: (count: number) => string;
    doneSummary: (done: number, total: number, errors: number) => string;
    doneSubtitle: (presetLabel: string) => string;
    downloadSingleMp3: string;
    downloadZip: (sizeMb: string) => string;
    saveToFolder: string;
    savedToFolderSuccess: (count: number, folderName: string) => string;
    saveToFolderError: (msg?: string) => string;
  };
  track: {
    embeddedOk: (w: number, h: number) => string;
    embeddedConvert: (sizePx: number) => string;
    customCover: string;
    defaultCover: string;
    searching: string;
    notFound: string;
    searchError: string;
    noCover: string;
    fileLabel: string;
    outputLabel: string;
    charsSuffix: string;
    spamCleaned: string;
    removeTooltip: string;
    artistLabel: string;
    artistPlaceholder: string;
    titleLabel: string;
    titlePlaceholder: string;
    albumLabel: string;
    albumPlaceholder: string;
    yearLabel: string;
    findOnline: string;
    hideSearch: string;
    retrySearch: string;
    notFoundHint: string;
    defaultCoverHint: string;
    customImageBtn: string;
    noCoverResult: string;
    downloadMp3: string;
    writeErrorFallback: string;
  };
  picker: {
    title: string;
    closeTooltip: string;
    artistPlaceholder: string;
    titlePlaceholder: string;
    searchBtn: string;
    nothingFound: string;
    searchErrorFallback: string;
  };
  guide: {
    title: string;
    fat32BulletTitle: string;
    fat32BulletBody: string;
    techBulletTitle: string;
    techBulletBody: string;
    limitsBulletTitle: string;
    limitsBulletBody: string;
    donateTitle: string;
    donateBody: string;
    donateBtn: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  uk: {
    metaTitle: 'AccordCover — Підготовка MP3 з обкладинками для Honda Accord 9',
    header: {
      subtitle: 'Підготовка MP3 та обкладинок для штатної магнітоли (USB FAT32)',
      donateLabel: 'На чашку кави',
      donateShortLabel: 'На каву',
      toggleFestive: 'Зимова атмосфера (увімк./вимк.)',
    },
    dropzone: {
      title: 'Перетягніть сюди MP3-файли, папку з музикою або ZIP-архів',
      subtitlePrefix: 'Підтримуються окремі треки, ціла папка разом із підпапками або',
      subtitleSuffix: 'архів. Усе обробляється локально у вашому браузері.',
      chooseFiles: 'Обрати MP3 / ZIP',
      chooseFolder: 'Обрати папку',
      badgeLocal: 'Без завантаження аудіо на сервер',
      profileHeading: 'Профіль магнітоли Honda Accord 9',
      sizeRule: (sizePx, maxKb) => `${sizePx}×${sizePx} Baseline JPEG • до ${maxKb} КБ`,
      safeFilenamesTitle: 'Безпечні імена файлів (≤ 60 символів)',
      safeFilenamesDesc: 'Accord може пропускати MP3 з іменами довшими за 64 символи.',
      autoFillAlbumTitle: 'Автозаповнювати порожній/спамний альбом',
      autoFillAlbumDesc: 'Підставляє реальну назву альбому зі знайденого релізу замість URL-сміття.',
      defaultCoverFallbackTitle: 'Запасна обкладинка, якщо не знайдено',
      defaultCoverFallbackDesc:
        'Автоматично додає фірмову вінілову обкладинку, якщо пошук не знайшов фото.',
      presets: {
        'accord-2013-verified': {
          label: 'Accord 9 Verified (300×300)',
          subtitle: '2013–2015 (8" i-MID)',
        },
        'accord-2016-display': {
          label: 'Accord 9 Display Audio (500×500)',
          subtitle: '2016–2017 (7" i-MID)',
        },
      },
    },
    notices: {
      emptyFolderOrFiles: 'У вибраній папці або файлах не знайдено жодного .mp3 чи .zip.',
      emptyDroppedFolder:
        'У перетягнутій папці не знайдено .mp3 або .zip файлів (або браузер не зміг прочитати папку — спробуйте кнопку «Обрати папку»).',
      folderReadFailed: (msg) =>
        msg
          ? `Не вдалося прочитати папку: ${msg}`
          : 'Не вдалося прочитати перетягнуту папку. Спробуйте кнопку «Обрати папку».',
      noMp3Found: 'Не знайдено жодного MP3-файлу у вибраних файлах чи архіві.',
      zipCreateFailed: 'Не вдалося сформувати ZIP.',
    },
    progress: {
      readingFiles: 'Читання вибраних файлів...',
      readingItem: (path) => `Читання: ${path}`,
      analyzingItem: (path) => `Аналіз тегів: ${path}`,
      searchingMissing: 'Пошук відсутніх обкладинок в інтернеті...',
      searchingItem: (cur, tot, title) => `Пошук обкладинки (${cur}/${tot}): ${title}`,
      processingItem: (cur, tot, title) => `Форматування MP3 (${cur}/${tot}): ${title}`,
      zipping: 'Пакування ZIP-архіву...',
      savingFolder: (cur, tot, path) => `Запис у папку (${cur}/${tot}): ${path}`,
    },
    workspace: {
      tracksCount: 'Треків:',
      withCover: 'З обкладинкою:',
      missingCover: 'Без обкладинки:',
      skippedNonMp3: 'Пропущено не-MP3:',
      clear: 'Очистити',
      processAll: (count) => `Підготувати всі MP3 для Accord (${count})`,
      doneSummary: (done, total, errors) =>
        `Готово! Оброблено ${done} з ${total} треків${errors > 0 ? ` (помилок: ${errors})` : ''}`,
      doneSubtitle: (presetLabel) =>
        `Усі MP3 перезібрані під стандарт ${presetLabel} (ID3v2.3.0 + Baseline JPEG).`,
      downloadSingleMp3: 'Завантажити готовий MP3',
      downloadZip: (sizeMb) => `Завантажити ZIP (${sizeMb} МБ)`,
      saveToFolder: 'Зберегти в папку / флешку',
      savedToFolderSuccess: (count, folderName) =>
        `Успішно збережено ${count} файл(ів) у папку «${folderName}».`,
      saveToFolderError: (msg) =>
        msg ? `Не вдалося зберегти у папку: ${msg}` : 'Не вдалося записати файли у вибрану папку.',
    },
    track: {
      embeddedOk: (w, h) => `Вшита OK (${w}×${h})`,
      embeddedConvert: (sizePx) => `Вшита → ${sizePx}×${sizePx}`,
      customCover: 'Своя картинка',
      defaultCover: 'Запасна',
      searching: 'Пошук...',
      notFound: 'Не знайдено',
      searchError: 'Помилка пошуку',
      noCover: 'Без обкладинки',
      fileLabel: 'Файл:',
      outputLabel: 'На виході:',
      charsSuffix: 'симв.',
      spamCleaned: 'Прибрано спам-теги',
      removeTooltip: 'Прибрати зі списку',
      artistLabel: 'Виконавець (TPE1)',
      artistPlaceholder: 'Виконавець',
      titleLabel: 'Назва пісні (TIT2)',
      titlePlaceholder: 'Назва треку',
      albumLabel: 'Альбом (TALB)',
      albumPlaceholder: 'Необов’язково',
      yearLabel: 'Рік',
      findOnline: 'Підібрати в інтернеті',
      hideSearch: 'Сховати пошук',
      retrySearch: 'Повторити пошук',
      notFoundHint:
        'Автопошук не знайшов обкладинку — перевірте виконавця/назву вище та натисніть «Повторити пошук» або виберіть свою картинку.',
      defaultCoverHint:
        'Онлайн-обкладинку не знайдено — буде вшита запасна. За потреби виправте теги вище й натисніть «Повторити пошук».',
      customImageBtn: 'Своя картинка',
      noCoverResult: 'без обкладинки',
      downloadMp3: 'Скачати MP3',
      writeErrorFallback: 'Помилка запису MP3',
    },
    picker: {
      title: 'Вибір обкладинки з інтернету',
      closeTooltip: 'Закрити',
      artistPlaceholder: 'Виконавець',
      titlePlaceholder: 'Назва пісні',
      searchBtn: 'Шукати',
      nothingFound: 'Нічого не знайдено. Спробуйте спростити запит або завантажте власну картинку.',
      searchErrorFallback: 'Помилка пошуку обкладинки',
    },
    guide: {
      title: 'Пам’ятка перед записом на USB-флешку для Honda Accord 9',
      fat32BulletTitle: 'Файлова система флешки:',
      fat32BulletBody:
        'обов’язково FAT32 (NTFS і exFAT магнітола не бачить; флешки 64+ ГБ у Windows форматуйте через Rufus або GUIFormat).',
      techBulletTitle: 'Технічні параметри вихідних файлів:',
      techBulletBody:
        'чистий ID3v2.3.0, текст UTF-16, обкладинка Baseline JPEG (SOF0) без EXIF/ICC, вирізані старі ID3v1/v2.4/APEv2 теги.',
      limitsBulletTitle: 'Ліміти папок:',
      limitsBulletBody:
        'до 999 папок, до 255 треків в одній папці, імена файлів автоматично вкладаються в безпечний ліміт до 64 символів.',
      donateTitle: 'Сервіс безкоштовний',
      donateBody:
        'Якщо AccordCover зекономив вам час і обкладинки запрацювали в авто — можете за бажанням пригостити автора символічною чашкою кави через Конверт Приват24.',
      donateBtn: 'На чашку кави',
    },
  },
  en: {
    metaTitle: 'AccordCover — Prepare MP3 & Album Art for Honda Accord 9',
    header: {
      subtitle: 'Prepare MP3 tags & album covers for Honda Accord 9 USB playback',
      donateLabel: 'Buy me a coffee ($1)',
      donateShortLabel: '$1',
      toggleFestive: 'Winter snow & icicles (on/off)',
    },
    dropzone: {
      title: 'Drop MP3 files, a music folder, or a ZIP archive here',
      subtitlePrefix: 'Supports single tracks, entire folders with subfolders, or',
      subtitleSuffix: 'archives. Everything is processed locally in your browser.',
      chooseFiles: 'Choose MP3 / ZIP',
      chooseFolder: 'Choose folder',
      badgeLocal: 'Audio never leaves your device',
      profileHeading: 'Honda Accord 9 head unit profile',
      sizeRule: (sizePx, maxKb) => `${sizePx}×${sizePx} Baseline JPEG • up to ${maxKb} KB`,
      safeFilenamesTitle: 'Safe filenames (≤ 60 characters)',
      safeFilenamesDesc: 'Accord may skip MP3 files with names longer than 64 characters.',
      autoFillAlbumTitle: 'Auto-fill empty or spam album tags',
      autoFillAlbumDesc: 'Replaces URL spam with the real album title from the matched release.',
      defaultCoverFallbackTitle: 'Use default cover if not found',
      defaultCoverFallbackDesc:
        'Automatically embeds the default vinyl artwork when online search finds no match.',
      presets: {
        'accord-2013-verified': {
          label: 'Accord 9 Verified (300×300)',
          subtitle: '2013–2015 (8" i-MID)',
        },
        'accord-2016-display': {
          label: 'Accord 9 Display Audio (500×500)',
          subtitle: '2016–2017 (7" i-MID)',
        },
      },
    },
    notices: {
      emptyFolderOrFiles: 'No .mp3 or .zip files found in the selected folder or files.',
      emptyDroppedFolder:
        'No .mp3 or .zip files found in the dropped folder (or the browser blocked reading it — try the "Choose folder" button).',
      folderReadFailed: (msg) =>
        msg
          ? `Could not read folder: ${msg}`
          : 'Could not read the dropped folder. Please try the "Choose folder" button.',
      noMp3Found: 'No MP3 files found in the selected files or archive.',
      zipCreateFailed: 'Failed to create ZIP archive.',
    },
    progress: {
      readingFiles: 'Reading selected files...',
      readingItem: (path) => `Reading: ${path}`,
      analyzingItem: (path) => `Analyzing tags: ${path}`,
      searchingMissing: 'Searching missing album art online...',
      searchingItem: (cur, tot, title) => `Finding cover art (${cur}/${tot}): ${title}`,
      processingItem: (cur, tot, title) => `Formatting MP3 (${cur}/${tot}): ${title}`,
      zipping: 'Packing ZIP archive...',
      savingFolder: (cur, tot, path) => `Writing to folder (${cur}/${tot}): ${path}`,
    },
    workspace: {
      tracksCount: 'Tracks:',
      withCover: 'With cover:',
      missingCover: 'No cover:',
      skippedNonMp3: 'Skipped non-MP3:',
      clear: 'Clear',
      processAll: (count) => `Prepare all MP3s for Accord (${count})`,
      doneSummary: (done, total, errors) =>
        `Done! Processed ${done} of ${total} tracks${errors > 0 ? ` (errors: ${errors})` : ''}`,
      doneSubtitle: (presetLabel) =>
        `All MP3 files rebuilt for ${presetLabel} (ID3v2.3.0 + Baseline JPEG).`,
      downloadSingleMp3: 'Download ready MP3',
      downloadZip: (sizeMb) => `Download ZIP (${sizeMb} MB)`,
      saveToFolder: 'Save to folder / USB',
      savedToFolderSuccess: (count, folderName) =>
        `Saved ${count} file(s) directly to folder "${folderName}".`,
      saveToFolderError: (msg) =>
        msg ? `Could not save to folder: ${msg}` : 'Could not write files to the selected folder.',
    },
    track: {
      embeddedOk: (w, h) => `Embedded OK (${w}×${h})`,
      embeddedConvert: (sizePx) => `Embedded → ${sizePx}×${sizePx}`,
      customCover: 'Custom image',
      defaultCover: 'Default art',
      searching: 'Searching...',
      notFound: 'Not found',
      searchError: 'Search error',
      noCover: 'No cover',
      fileLabel: 'File:',
      outputLabel: 'Output:',
      charsSuffix: 'chars',
      spamCleaned: 'Spam tags cleaned',
      removeTooltip: 'Remove from list',
      artistLabel: 'Artist (TPE1)',
      artistPlaceholder: 'Artist',
      titleLabel: 'Title (TIT2)',
      titlePlaceholder: 'Track title',
      albumLabel: 'Album (TALB)',
      albumPlaceholder: 'Optional',
      yearLabel: 'Year',
      findOnline: 'Find online',
      hideSearch: 'Hide search',
      retrySearch: 'Retry search',
      notFoundHint:
        'No cover found automatically — edit Artist/Title above and click "Retry search", or upload a custom image.',
      defaultCoverHint:
        'No online match — default vinyl cover will be embedded. Edit Artist/Title above and click "Retry search" if needed.',
      customImageBtn: 'Custom image',
      noCoverResult: 'no cover',
      downloadMp3: 'Download MP3',
      writeErrorFallback: 'Failed to write MP3',
    },
    picker: {
      title: 'Choose cover art online',
      closeTooltip: 'Close',
      artistPlaceholder: 'Artist',
      titlePlaceholder: 'Song title',
      searchBtn: 'Search',
      nothingFound: 'Nothing found. Try simplifying the query or upload a custom image.',
      searchErrorFallback: 'Cover search failed',
    },
    guide: {
      title: 'USB flash drive checklist for Honda Accord 9',
      fat32BulletTitle: 'USB file system:',
      fat32BulletBody:
        'must be FAT32 (NTFS and exFAT are not recognized; for 64GB+ drives on Windows use Rufus or GUIFormat).',
      techBulletTitle: 'Output MP3 specification:',
      techBulletBody:
        'clean ID3v2.3.0, UTF-16 text frames, Baseline JPEG (SOF0) without EXIF/ICC, legacy ID3v1/v2.4/APEv2 tags stripped.',
      limitsBulletTitle: 'Folder & file limits:',
      limitsBulletBody:
        'up to 999 folders, 255 tracks per folder, and filenames automatically kept under the safe 64-character limit.',
      donateTitle: '100% Free Tool',
      donateBody:
        'If AccordCover saved you time and album art shows up cleanly in your car, feel free to treat the creator to a cup of coffee! Opens Monobank Jar (45 UAH ≈ $1 USD — Apple Pay, Google Pay, or any card).',
      donateBtn: 'Buy me a coffee ($1)',
    },
  },
};
