export type CoverProviderSource = 'itunes' | 'deezer' | 'musicbrainz';

export interface CoverCandidate {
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

export interface CoverSearchResponsePayload {
  query: string;
  candidates: CoverCandidate[];
}

const ALLOWED_IMAGE_HOST_SUFFIXES = [
  'mzstatic.com',
  'dzcdn.net',
  'coverartarchive.org',
  'archive.org',
];

const USER_AGENT = 'AccordCoverWeb/1.0 (+https://github.com/accord-cover-web)';
const UPSTREAM_TIMEOUT_MS = 8000;
const MAX_PROXY_IMAGE_BYTES = 8 * 1024 * 1024;

const SEARCH_HTML_ENTITIES: Record<string, string> = {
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

export function cleanSearchQueryText(input: string): string {
  if (!input) return '';
  let text = input;
  if (text.includes('&')) {
    text = text
      .replace(/&([a-z]+);/gi, (full, name: string) => SEARCH_HTML_ENTITIES[name.toLowerCase()] ?? full)
      .replace(/&#(\d+);/g, (full, dec: string) => {
        const code = Number.parseInt(dec, 10);
        return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
      })
      .replace(/&#x([0-9a-f]+);/gi, (full, hex: string) => {
        const code = Number.parseInt(hex, 16);
        return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
      });
  }
  return text
    .replace(/\\(['"])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSimplifiedSearchQuery(query: {
  artist: string;
  title: string;
  album: string;
}): { artist: string; title: string; album: string } {
  let artist = cleanSearchQueryText(query.artist)
    .replace(/\s*[\[(][^)\]]*[\])]/g, ' ')
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, '')
    .replace(/_/g, ' ');
  if (/[,;]/.test(artist)) {
    const primary = artist.split(/[,;]/)[0]?.trim();
    if (primary && primary.length >= 2) artist = primary;
  }
  artist = artist.replace(/[^\p{L}\p{N}\s'&-]+/gu, ' ').replace(/\s+/g, ' ').trim();

  let title = cleanSearchQueryText(query.title)
    .replace(/\.mp3$/i, '')
    .replace(/^\s*(?:\d{1,3}\s*[.\-_)]\s*|\[\d{1,3}\]\s*)/, '')
    .replace(/_/g, ' ');

  if (artist && title) {
    const lowerArtist = artist.toLowerCase();
    for (const sep of [' - ', ' — ', ' – ', ': ']) {
      const prefix = `${lowerArtist}${sep}`;
      if (title.toLowerCase().startsWith(prefix)) {
        const rest = title.slice(prefix.length).trim();
        if (rest) title = rest;
        break;
      }
    }
  }

  const withoutBrackets = title.replace(/\s*[\[(][^)\]]*[\])]/g, ' ').trim();
  if (withoutBrackets) title = withoutBrackets;

  const withoutFeat = title.replace(/\s*[-(\[]?\s*(?:feat\.?|ft\.?|featuring)\s+.+$/i, '').trim();
  if (withoutFeat) title = withoutFeat;

  title = title
    .replace(/[^\p{L}\p{N}\s'-]+/gu, ' ')
    .replace(/(?:^|\s)-+(?:\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { artist, title, album: '' };
}

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u2018\u2019'`]/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAllowedCoverImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_IMAGE_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

export function scoreCandidate(
  candidate: { artist: string; title: string; album: string; source: CoverProviderSource },
  query: { artist: string; title: string; album: string },
): number {
  let score = 0;
  const qArtist = normalizeSearchText(query.artist);
  const qTitle = normalizeSearchText(query.title);
  const qAlbum = normalizeSearchText(query.album);

  const cArtist = normalizeSearchText(candidate.artist);
  const cTitle = normalizeSearchText(candidate.title);
  const cAlbum = normalizeSearchText(candidate.album);

  if (qTitle && cTitle) {
    if (cTitle === qTitle) score += 50;
    else if (cTitle.includes(qTitle) || qTitle.includes(cTitle)) score += 30;
    else {
      const qTokens = qTitle.split(' ').filter((t) => t.length > 1);
      const hits = qTokens.filter((t) => cTitle.includes(t)).length;
      if (qTokens.length > 0) score += Math.round((hits / qTokens.length) * 24);
    }
  }

  if (qArtist && cArtist) {
    if (cArtist === qArtist) score += 45;
    else if (cArtist.includes(qArtist) || qArtist.includes(cArtist)) score += 28;
    else {
      const aTokens = qArtist.split(' ').filter((t) => t.length > 1);
      const hits = aTokens.filter((t) => cArtist.includes(t)).length;
      if (aTokens.length > 0) score += Math.round((hits / aTokens.length) * 20);
    }
  }

  if (qAlbum && cAlbum) {
    if (cAlbum === qAlbum) score += 15;
    else if (cAlbum.includes(qAlbum) || qAlbum.includes(cAlbum)) score += 8;
  }

  // Slight preference for iTunes square master artwork when scores tie
  if (candidate.source === 'itunes') score += 3;
  if (candidate.source === 'deezer') score += 2;

  return score;
}

async function fetchJsonWithTimeout<T>(url: string, headers?: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface ItunesResultItem {
  trackId?: number;
  collectionId?: number;
  artistName?: string;
  trackName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  releaseDate?: string;
}

function upgradeItunesArtworkUrl(url: string, targetSize: string): string {
  return url.replace(/\/\d+x\d+bb\.(jpg|jpeg|png)$/i, `/${targetSize}bb.jpg`);
}

async function searchItunes(query: {
  artist: string;
  title: string;
  album: string;
}): Promise<CoverCandidate[]> {
  const term = [query.artist, query.title, !query.title ? query.album : '']
    .filter(Boolean)
    .join(' ')
    .trim();
  if (!term) return [];

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=8`;
  const data = await fetchJsonWithTimeout<{ results?: ItunesResultItem[] }>(url);
  if (!data?.results?.length) return [];

  const candidates: CoverCandidate[] = [];
  for (const item of data.results) {
    const rawArt = item.artworkUrl100 || item.artworkUrl60;
    if (!rawArt) continue;
    const imageUrl = upgradeItunesArtworkUrl(rawArt, '600x600');
    const previewUrl = upgradeItunesArtworkUrl(rawArt, '300x300');
    if (!isAllowedCoverImageUrl(imageUrl)) continue;

    const artist = item.artistName?.trim() || '';
    const title = item.trackName?.trim() || '';
    const album = item.collectionName?.trim() || '';
    const yearMatch = item.releaseDate?.match(/^(\d{4})/);

    candidates.push({
      id: `itunes:${item.collectionId ?? item.trackId ?? imageUrl}`,
      source: 'itunes',
      imageUrl,
      previewUrl,
      artist,
      title,
      album,
      year: yearMatch ? Number(yearMatch[1]) : undefined,
      score: scoreCandidate({ artist, title, album, source: 'itunes' }, query),
    });
  }
  return candidates;
}

interface DeezerTrackItem {
  id: number;
  title?: string;
  artist?: { name?: string };
  album?: {
    id?: number;
    title?: string;
    cover_medium?: string;
    cover_big?: string;
    cover_xl?: string;
  };
}

async function searchDeezer(query: {
  artist: string;
  title: string;
  album: string;
}): Promise<CoverCandidate[]> {
  const parts: string[] = [];
  if (query.artist) parts.push(`artist:"${query.artist}"`);
  if (query.title) parts.push(`track:"${query.title}"`);
  const strictQ = parts.join(' ').trim();
  const fallbackQ = [query.artist, query.title || query.album].filter(Boolean).join(' ').trim();
  const q = strictQ || fallbackQ;
  if (!q) return [];

  const fetchList = async (searchExpr: string) => {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(searchExpr)}&limit=8`;
    return fetchJsonWithTimeout<{ data?: DeezerTrackItem[] }>(url);
  };

  let data = await fetchList(q);
  if (!data?.data?.length && strictQ && fallbackQ && strictQ !== fallbackQ) {
    data = await fetchList(fallbackQ);
  }
  if (!data?.data?.length) return [];

  const candidates: CoverCandidate[] = [];
  for (const item of data.data) {
    const imageUrl = item.album?.cover_big || item.album?.cover_xl;
    const previewUrl = item.album?.cover_medium || imageUrl;
    if (!imageUrl || !previewUrl || !isAllowedCoverImageUrl(imageUrl)) continue;

    const artist = item.artist?.name?.trim() || '';
    const title = item.title?.trim() || '';
    const album = item.album?.title?.trim() || '';

    candidates.push({
      id: `deezer:${item.album?.id ?? item.id}`,
      source: 'deezer',
      imageUrl,
      previewUrl,
      artist,
      title,
      album,
      score: scoreCandidate({ artist, title, album, source: 'deezer' }, query),
    });
  }
  return candidates;
}

interface MusicBrainzRecording {
  id: string;
  title?: string;
  'artist-credit'?: Array<{ name?: string; artist?: { name?: string } }>;
  releases?: Array<{ id: string; title?: string; date?: string }>;
}

async function searchMusicBrainz(query: {
  artist: string;
  title: string;
  album: string;
}): Promise<CoverCandidate[]> {
  const clauses: string[] = [];
  if (query.title) clauses.push(`recording:"${query.title.replace(/"/g, '')}"`);
  if (query.artist) clauses.push(`artist:"${query.artist.replace(/"/g, '')}"`);
  if (!clauses.length && query.album) {
    clauses.push(`release:"${query.album.replace(/"/g, '')}"`);
  }
  if (!clauses.length) return [];

  const mbUrl = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(clauses.join(' AND '))}&fmt=json&limit=4`;
  const data = await fetchJsonWithTimeout<{ recordings?: MusicBrainzRecording[] }>(mbUrl);
  if (!data?.recordings?.length) return [];

  const seenReleases = new Set<string>();
  const checks: Promise<CoverCandidate | null>[] = [];

  for (const rec of data.recordings) {
    const artist =
      rec['artist-credit']
        ?.map((c) => c.name || c.artist?.name || '')
        .filter(Boolean)
        .join(', ') || '';
    const title = rec.title?.trim() || '';

    for (const rel of rec.releases ?? []) {
      if (!rel.id || seenReleases.has(rel.id) || checks.length >= 4) continue;
      seenReleases.add(rel.id);

      const caaUrl = `https://coverartarchive.org/release/${rel.id}/front-500`;
      const album = rel.title?.trim() || '';
      const yearMatch = rel.date?.match(/^(\d{4})/);

      checks.push(
        (async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          try {
            const headRes = await fetch(caaUrl, {
              method: 'HEAD',
              headers: { 'User-Agent': USER_AGENT },
              redirect: 'follow',
              signal: controller.signal,
            });
            if (!headRes.ok || !isAllowedCoverImageUrl(headRes.url)) return null;
            return {
              id: `mb:${rel.id}`,
              source: 'musicbrainz',
              imageUrl: headRes.url,
              previewUrl: headRes.url,
              artist,
              title,
              album,
              year: yearMatch ? Number(yearMatch[1]) : undefined,
              score: scoreCandidate({ artist, title, album, source: 'musicbrainz' }, query),
            };
          } catch {
            return null;
          } finally {
            clearTimeout(timer);
          }
        })(),
      );
    }
  }

  const resolved = await Promise.all(checks);
  return resolved.filter((item): item is CoverCandidate => item !== null);
}

export function deduplicateAndRankCandidates(
  candidates: CoverCandidate[],
  limit = 6,
): CoverCandidate[] {
  const sorted = [...candidates].sort((a, b) => b.score - a.score);
  const seenImages = new Set<string>();
  const seenAlbums = new Set<string>();
  const output: CoverCandidate[] = [];

  for (const item of sorted) {
    if (seenImages.has(item.imageUrl)) continue;
    const albumKey = `${normalizeSearchText(item.artist)}::${normalizeSearchText(item.album)}::${item.source}`;
    if (item.album && seenAlbums.has(albumKey)) continue;

    seenImages.add(item.imageUrl);
    if (item.album) seenAlbums.add(albumKey);
    output.push(item);

    if (output.length >= limit) break;
  }

  return output;
}

export async function handleCoverSearchRequest(requestUrl: URL): Promise<Response> {
  const artist = cleanSearchQueryText(requestUrl.searchParams.get('artist') || '').slice(0, 140);
  const title = cleanSearchQueryText(requestUrl.searchParams.get('title') || '').slice(0, 140);
  const album = cleanSearchQueryText(requestUrl.searchParams.get('album') || '').slice(0, 140);

  if (!artist && !title && !album) {
    return Response.json(
      { error: 'Потрібен принаймні виконавець або назва пісні для пошуку.' },
      { status: 400 },
    );
  }

  const query = { artist, title, album };
  const [itunesResults, deezerResults] = await Promise.all([
    searchItunes(query),
    searchDeezer(query),
  ]);

  let combined = [...itunesResults, ...deezerResults];
  const simplified = buildSimplifiedSearchQuery(query);
  const hasDifferentSimplified =
    (Boolean(simplified.artist) || Boolean(simplified.title)) &&
    (simplified.artist !== query.artist || simplified.title !== query.title);

  // Stage 2: retry with simplified artist/title when messy tags (track numbers, brackets, feat., junk symbols) fail
  const topScorePrimary = combined.reduce((max, item) => Math.max(max, item.score), 0);
  if (hasDifferentSimplified && (combined.length === 0 || topScorePrimary < 35)) {
    const [relaxedItunes, relaxedDeezer] = await Promise.all([
      searchItunes(simplified),
      searchDeezer(simplified),
    ]);
    for (const item of [...relaxedItunes, ...relaxedDeezer]) {
      combined.push({
        ...item,
        score: Math.max(scoreCandidate(item, query), item.score - 3),
      });
    }
  }

  // Fallback to MusicBrainz + Cover Art Archive only when primary/relaxed sources yielded no strong matches
  const topScore = combined.reduce((max, item) => Math.max(max, item.score), 0);
  if (combined.length === 0 || topScore < 25) {
    const mbQuery = simplified.artist || simplified.title ? simplified : query;
    const mbResults = await searchMusicBrainz(mbQuery);
    for (const item of mbResults) {
      combined.push({
        ...item,
        score: Math.max(scoreCandidate(item, query), item.score - 3),
      });
    }
  }

  const candidates = deduplicateAndRankCandidates(combined, 6);
  const payload: CoverSearchResponsePayload = {
    query: [artist, title].filter(Boolean).join(' - ') || album,
    candidates,
  };

  return Response.json(payload, {
    headers: {
      'Cache-Control': candidates.length > 0 ? 'public, max-age=86400' : 'no-store',
    },
  });
}

export async function handleCoverImageProxyRequest(requestUrl: URL): Promise<Response> {
  const target = requestUrl.searchParams.get('url') || '';
  if (!isAllowedCoverImageUrl(target)) {
    return Response.json(
      { error: 'Недозволений URL зображення обкладинки.' },
      { status: 403 },
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/*',
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return Response.json(
        { error: `Джерело обкладинки повернуло статус ${upstream.status}.` },
        { status: 502 },
      );
    }

    if (!isAllowedCoverImageUrl(upstream.url || target)) {
      return Response.json(
        { error: 'Редирект на недозволений домен заблоковано.' },
        { status: 403 },
      );
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return Response.json(
        { error: 'Отриманий ресурс не є зображенням.' },
        { status: 415 },
      );
    }

    const contentLength = Number(upstream.headers.get('content-length') || '0');
    if (contentLength > MAX_PROXY_IMAGE_BYTES) {
      return Response.json({ error: 'Зображення занадто велике.' }, { status: 413 });
    }

    const body = await upstream.arrayBuffer();
    if (body.byteLength > MAX_PROXY_IMAGE_BYTES) {
      return Response.json({ error: 'Зображення занадто велике.' }, { status: 413 });
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return Response.json(
      { error: 'Таймаут або мережева помилка завантаження обкладинки.' },
      { status: 504 },
    );
  } finally {
    clearTimeout(timer);
  }
}
