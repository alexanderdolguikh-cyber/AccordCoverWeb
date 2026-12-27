import { cleanMetadataString, parseArtistAndTitleFromFilename } from './filenameParser';

export type CoverProviderSource = 'itunes' | 'deezer' | 'musicbrainz';

export interface CoverSearchCandidate {
  id: string;
  source: CoverProviderSource;
  imageUrl: string;
  previewUrl: string;
  artist: string;
  title: string;
  album: string;
  year?: number;
  score: number;
}

export interface DownloadedCoverImage {
  bytes: Uint8Array;
  mimeType: string;
}

export const DEFAULT_COVER_PATH = '/default-cover.webp';

const searchCache = new Map<string, Promise<CoverSearchCandidate[]>>();
const imageCache = new Map<string, Promise<DownloadedCoverImage>>();
let defaultCoverPromise: Promise<DownloadedCoverImage> | null = null;

function makeSearchCacheKey(artist: string, title: string, album: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}::${album.trim().toLowerCase()}`;
}

export function clearCoverCaches(): void {
  searchCache.clear();
  imageCache.clear();
  defaultCoverPromise = null;
}

export function fetchDefaultCoverBytes(): Promise<DownloadedCoverImage> {
  if (defaultCoverPromise) return defaultCoverPromise;

  defaultCoverPromise = (async () => {
    const res = await fetch(DEFAULT_COVER_PATH);
    if (!res.ok) {
      throw new Error(`Не вдалося завантажити стандартну обкладинку (${res.status})`);
    }
    const mimeType = res.headers.get('content-type') || 'image/webp';
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { bytes, mimeType };
  })().catch((err) => {
    defaultCoverPromise = null;
    throw err;
  });

  return defaultCoverPromise;
}

export function buildCoverImageProxyUrl(externalImageUrl: string): string {
  return `/api/cover-image?url=${encodeURIComponent(externalImageUrl)}`;
}

export function searchCoverCandidates(params: {
  artist: string;
  title: string;
  album?: string;
}): Promise<CoverSearchCandidate[]> {
  const artist = params.artist.trim();
  const title = params.title.trim();
  const album = (params.album || '').trim();

  if (!artist && !title && !album) {
    return Promise.resolve([]);
  }

  const key = makeSearchCacheKey(artist, title, album);
  const existing = searchCache.get(key);
  if (existing) return existing;

  const requestPromise = (async () => {
    const qs = new URLSearchParams();
    if (artist) qs.set('artist', artist);
    if (title) qs.set('title', title);
    if (album) qs.set('album', album);

    const res = await fetch(`/api/cover-search?${qs.toString()}`);
    if (!res.ok) {
      throw new Error(`Пошук обкладинки повернув помилку (${res.status})`);
    }
    const payload = (await res.json()) as { candidates?: CoverSearchCandidate[] };
    return payload.candidates ?? [];
  })().catch((err) => {
    // Allow retries on transient failures instead of caching rejected promises forever
    searchCache.delete(key);
    throw err;
  });

  searchCache.set(key, requestPromise);
  return requestPromise;
}

function normalizeQueryPair(artist: string, title: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
}

function buildSlugFallbackTitle(originalFilename: string, knownArtist: string): string {
  const baseName = (originalFilename.split(/[\\/]/).pop() ?? originalFilename).replace(/\.mp3$/i, '');
  let slug = cleanMetadataString(baseName)
    .replace(/^\s*(?:\d{1,3}\s*[.\-_)]\s*|\[\d{1,3}\]\s*)/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(?:official|music|video|audio|lyrics?|visualizer|hd|hq|320\s*kbps|256\s*kbps|192\s*kbps|128\s*kbps|mp3|flac|remastered)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const artistNorm = knownArtist.trim().toLowerCase();
  if (artistNorm && slug.toLowerCase().startsWith(`${artistNorm} `)) {
    const rest = slug.slice(artistNorm.length).trim();
    if (rest) slug = rest;
  }
  return slug;
}

/**
 * Searches cover candidates using primary tags first, and if nothing matches,
 * falls back automatically to artist/title extracted from the MP3 filename.
 */
export async function searchCoverWithFallback(params: {
  artist: string;
  title: string;
  album?: string;
  originalFilename?: string;
}): Promise<{ candidates: CoverSearchCandidate[]; usedFallback: boolean }> {
  const artist = cleanMetadataString(params.artist);
  const title = cleanMetadataString(params.title);
  const album = cleanMetadataString(params.album);

  const primary = await searchCoverCandidates({ artist, title, album });
  if (primary.length > 0 || !params.originalFilename) {
    return { candidates: primary, usedFallback: false };
  }

  const tried = new Set<string>([normalizeQueryPair(artist, title)]);
  const fallbackQueries: Array<{ artist: string; title: string }> = [];

  const fromFile = parseArtistAndTitleFromFilename(params.originalFilename);
  if (fromFile.title && !/^untitled track$/i.test(fromFile.title)) {
    fallbackQueries.push({
      artist: fromFile.artist || artist,
      title: fromFile.title,
    });
  }

  const slugTitle = buildSlugFallbackTitle(params.originalFilename, artist || fromFile.artist);
  if (slugTitle && !/^untitled track$/i.test(slugTitle)) {
    fallbackQueries.push({
      artist: artist || fromFile.artist,
      title: slugTitle,
    });
  }

  for (const q of fallbackQueries) {
    const sig = normalizeQueryPair(q.artist, q.title);
    if (!q.title.trim() || tried.has(sig)) continue;
    tried.add(sig);

    const found = await searchCoverCandidates({
      artist: q.artist,
      title: q.title,
    });
    if (found.length > 0) {
      return { candidates: found, usedFallback: true };
    }
  }

  return { candidates: [], usedFallback: false };
}

export function fetchCoverImageBytes(externalImageUrl: string): Promise<DownloadedCoverImage> {
  const cached = imageCache.get(externalImageUrl);
  if (cached) return cached;

  const downloadPromise = (async () => {
    const proxyUrl = buildCoverImageProxyUrl(externalImageUrl);
    const res = await fetch(proxyUrl);
    if (!res.ok) {
      throw new Error(`Не вдалося завантажити обкладинку (${res.status})`);
    }
    const mimeType = res.headers.get('content-type') || 'image/jpeg';
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { bytes, mimeType };
  })().catch((err) => {
    imageCache.delete(externalImageUrl);
    throw err;
  });

  imageCache.set(externalImageUrl, downloadPromise);
  return downloadPromise;
}

/**
 * Runs async tasks with bounded concurrency to stay polite to upstream metadata APIs
 * while keeping batch ZIP cover lookup fast.
 */
export async function runWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  const limit = Math.max(1, Math.min(concurrency, items.length));
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => next()));
}
