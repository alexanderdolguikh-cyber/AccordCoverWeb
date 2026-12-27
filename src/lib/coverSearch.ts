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

const searchCache = new Map<string, Promise<CoverSearchCandidate[]>>();
const imageCache = new Map<string, Promise<DownloadedCoverImage>>();

function makeSearchCacheKey(artist: string, title: string, album: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}::${album.trim().toLowerCase()}`;
}

export function clearCoverCaches(): void {
  searchCache.clear();
  imageCache.clear();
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
