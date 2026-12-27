const SPAM_URL_OR_DOMAIN_RE =
  /(https?:\/\/|www\.|\.[a-z]{2,4}\b|t\.me\/|@[a-z0-9_]{3,}|miyzvuk|zaycev|mp3party|muzmo|hitmo|kissvk|sefon|drivemusic|zvukoff|pesni)/i;

const GENERIC_PLACEHOLDER_RE =
  /^(unknown(\s+(artist|album|title))?|untitled|track\s*\d+|audio\s*track|no\s*(artist|album|title))$/i;

const FILENAME_NOISE_RE =
  /\s*[\[(](?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|hd|4k)|lyrics?|visualizer|audio|hd|hq|320\s*kbps|256\s*kbps|192\s*kbps|128\s*kbps|mp3|flac|explicit|clean|remastered(?:\s+\d{4})?|https?:\/\/[^)\]]+|www\.[^)\]]+|[a-z0-9-]+\.(?:net|com|org|ru|ua|su|kz|info|fm))[\])]/gi;

const LEADING_TRACK_NUM_RE = /^\s*(?:\d{1,3}\s*[.\-_)]\s*|\[\d{1,3}\]\s*)/;

const HTML_NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  apos: "'",
  lsquo: "'",
  rsquo: "'",
  quot: '"',
  ldquo: '"',
  rdquo: '"',
  nbsp: ' ',
  ndash: '-',
  mdash: '-',
  hellip: '...',
};

export function decodeHtmlEntities(value: string): string {
  if (!value || !value.includes('&')) return value;

  // Named pass first so double-encoded entities like &amp;#039; decode cleanly
  const afterNamed = value.replace(/&([a-z]+);/gi, (full, name: string) => {
    const replacement = HTML_NAMED_ENTITIES[name.toLowerCase()];
    return replacement ?? full;
  });

  return afterNamed
    .replace(/&#(\d+);/g, (full, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return isSafeUnicodeCodePoint(code) ? String.fromCodePoint(code) : full;
    })
    .replace(/&#x([0-9a-f]+);/gi, (full, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return isSafeUnicodeCodePoint(code) ? String.fromCodePoint(code) : full;
    });
}

function isSafeUnicodeCodePoint(code: number): boolean {
  return code >= 32 && code <= 0x10ffff && !(code >= 0x7f && code <= 0x9f);
}

export function isGarbageTagValue(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (SPAM_URL_OR_DOMAIN_RE.test(trimmed)) return true;
  if (GENERIC_PLACEHOLDER_RE.test(trimmed)) return true;
  return false;
}

export function cleanMetadataString(value: string | undefined | null): string {
  if (!value) return '';
  return decodeHtmlEntities(value)
    .replace(/\\(['"])/g, '$1')
    .replace(/\\\\/g, '\\')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripEmbeddedSpamDomains(value: string): { value: string; hadSpam: boolean } {
  let cleaned = value;
  const stripBracketed = cleaned.replace(
    /\s*[\[(]([^)\]]+)[\])]/g,
    (full, inner: string) => (SPAM_URL_OR_DOMAIN_RE.test(inner) ? '' : full),
  );
  let hadSpam = stripBracketed !== cleaned;
  cleaned = stripBracketed;

  const stripTrailingUrl = cleaned.replace(
    /\s*[-|]\s*(?:https?:\/\/\S+|www\.\S+|[a-z0-9-]+\.(?:net|com|org|ru|ua|su|kz|info|fm)\b.*)$/i,
    '',
  );
  if (stripTrailingUrl !== cleaned) {
    hadSpam = true;
    cleaned = stripTrailingUrl;
  }

  return { value: cleaned.replace(/\s+/g, ' ').trim(), hadSpam };
}

export function stripLeadingDuplicateArtist(artist: string, title: string): string {
  const cleanArtist = artist.trim();
  const cleanTitle = title.trim();
  if (!cleanArtist || !cleanTitle) return cleanTitle;

  const lowerArtist = cleanArtist.toLowerCase();
  const lowerTitle = cleanTitle.toLowerCase();
  for (const sep of [' - ', ' — ', ' – ', ': ']) {
    const prefix = `${lowerArtist}${sep}`;
    if (lowerTitle.startsWith(prefix)) {
      const rest = cleanTitle.slice(prefix.length).trim();
      if (rest.length > 0) return rest;
    }
  }
  return cleanTitle;
}

export function parseArtistAndTitleFromFilename(filenameOrPath: string): {
  artist: string;
  title: string;
} {
  const baseName = filenameOrPath.split(/[\\/]/).pop() ?? filenameOrPath;
  const withoutExt = baseName.replace(/\.mp3$/i, '');
  let cleaned = withoutExt
    .replace(FILENAME_NOISE_RE, '')
    .replace(/_/g, ' ')
    .replace(LEADING_TRACK_NUM_RE, '')
    .replace(/\s+/g, ' ')
    .trim();

  const separators = [' — ', ' – ', ' - ', ' ~ '];
  for (const sep of separators) {
    const idx = cleaned.indexOf(sep);
    if (idx > 0) {
      const artist = cleaned.slice(0, idx).trim();
      const title = cleaned.slice(idx + sep.length).trim();
      if (artist && title) {
        return { artist, title };
      }
    }
  }

  // Fallback for "Artist-Title" without spaces around dash
  const compactMatch = cleaned.match(/^(.{2,}?)-(.{2,})$/);
  if (compactMatch) {
    return {
      artist: compactMatch[1].trim(),
      title: compactMatch[2].trim(),
    };
  }

  return {
    artist: '',
    title: cleaned || 'Untitled Track',
  };
}

/**
 * Ensures filenames stay FAT32-safe and within Honda Accord 9's 64-character limit
 * (including `.mp3` extension).
 */
export function sanitizeFilenameForAccord(
  filename: string,
  maxLength = 60,
): string {
  const base = filename.trim().replace(/\.mp3$/i, '');
  const safeBase = base
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');

  const maxStemLength = Math.max(8, maxLength - 4);
  const stem = (safeBase || 'track').slice(0, maxStemLength).trim().replace(/[. ]+$/, '');
  return `${stem || 'track'}.mp3`;
}

export function buildRecommendedFilename(
  artist: string,
  title: string,
  fallbackFilename: string,
  maxLength = 60,
): string {
  const cleanArtist = cleanMetadataString(artist);
  const cleanTitle = cleanMetadataString(title);
  if (cleanArtist && cleanTitle) {
    return sanitizeFilenameForAccord(`${cleanArtist} - ${cleanTitle}.mp3`, maxLength);
  }
  if (cleanTitle) {
    return sanitizeFilenameForAccord(`${cleanTitle}.mp3`, maxLength);
  }
  return sanitizeFilenameForAccord(fallbackFilename, maxLength);
}

/**
 * Replaces the filename portion of a ZIP relative path while keeping its parent
 * directory structure and preventing path collisions after filename truncation.
 */
export function resolveUniqueZipPath(
  originalRelativePath: string,
  targetFilename: string,
  usedPaths: Set<string>,
  maxFilenameLength = 60,
): string {
  const normalized = originalRelativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const lastSlash = normalized.lastIndexOf('/');
  const folderPrefix = lastSlash >= 0 ? normalized.slice(0, lastSlash + 1) : '';
  const safeName = sanitizeFilenameForAccord(targetFilename, maxFilenameLength);

  let candidate = `${folderPrefix}${safeName}`;
  if (!usedPaths.has(candidate.toLowerCase())) {
    usedPaths.add(candidate.toLowerCase());
    return candidate;
  }

  const stem = safeName.replace(/\.mp3$/i, '');
  let counter = 2;
  while (true) {
    const suffix = ` (${counter})`;
    const maxStem = Math.max(4, maxFilenameLength - 4 - suffix.length);
    const numberedName = `${stem.slice(0, maxStem).trim()}${suffix}.mp3`;
    candidate = `${folderPrefix}${numberedName}`;
    if (!usedPaths.has(candidate.toLowerCase())) {
      usedPaths.add(candidate.toLowerCase());
      return candidate;
    }
    counter += 1;
  }
}
