import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSimplifiedSearchQuery,
  cleanSearchQueryText,
  deduplicateAndRankCandidates,
  handleCoverImageProxyRequest,
  isAllowedCoverImageUrl,
  scoreCandidate,
  type CoverCandidate,
} from '../../../functions/_lib/coverProviders';
import {
  clearCoverCaches,
  DEFAULT_COVER_PATH,
  fetchCoverImageBytes,
  fetchDefaultCoverBytes,
  runWithConcurrency,
  searchCoverCandidates,
  searchCoverWithFallback,
} from '../coverSearch';

describe('coverProviders security & ranking', () => {
  it('blocks non-HTTPS and non-allowlisted CDN URLs against SSRF', () => {
    expect(isAllowedCoverImageUrl('https://is1-ssl.mzstatic.com/image/thumb/x/600x600bb.jpg')).toBe(
      true,
    );
    expect(isAllowedCoverImageUrl('https://e-cdns-images.dzcdn.net/images/cover/abc/500x500.jpg')).toBe(
      true,
    );
    expect(isAllowedCoverImageUrl('https://ia601803.us.archive.org/1/items/mbid/123.jpg')).toBe(
      true,
    );
    expect(isAllowedCoverImageUrl('http://is1-ssl.mzstatic.com/image/a.jpg')).toBe(false);
    expect(isAllowedCoverImageUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedCoverImageUrl('https://evil-mzstatic.com/cover.jpg')).toBe(false);
    expect(isAllowedCoverImageUrl('not-a-url')).toBe(false);
  });

  it('rejects disallowed proxy requests immediately with 403', async () => {
    const res = await handleCoverImageProxyRequest(
      new URL('http://localhost/api/cover-image?url=http://127.0.0.1:8080/secret'),
    );
    expect(res.status).toBe(403);
  });

  it('scores exact artist + title matches higher than partial matches and deduplicates albums', () => {
    const query = { artist: 'Aerosmith', title: 'Crazy', album: 'Get A Grip' };
    const exactScore = scoreCandidate(
      { artist: 'Aerosmith', title: 'Crazy', album: 'Get A Grip', source: 'itunes' },
      query,
    );
    const wrongScore = scoreCandidate(
      { artist: 'Gnarls Barkley', title: 'Crazy', album: 'St. Elsewhere', source: 'deezer' },
      query,
    );
    expect(exactScore).toBeGreaterThan(wrongScore);

    const candidates: CoverCandidate[] = [
      {
        id: '1',
        source: 'itunes',
        imageUrl: 'https://is1-ssl.mzstatic.com/a.jpg',
        previewUrl: 'https://is1-ssl.mzstatic.com/a300.jpg',
        artist: 'Aerosmith',
        title: 'Crazy',
        album: 'Get A Grip',
        score: exactScore,
      },
      {
        id: '2',
        source: 'itunes',
        imageUrl: 'https://is1-ssl.mzstatic.com/b.jpg',
        previewUrl: 'https://is1-ssl.mzstatic.com/b300.jpg',
        artist: 'Aerosmith',
        title: 'Crazy (Edit)',
        album: 'Get A Grip',
        score: exactScore - 10,
      },
      {
        id: '3',
        source: 'deezer',
        imageUrl: 'https://e-cdns-images.dzcdn.net/c.jpg',
        previewUrl: 'https://e-cdns-images.dzcdn.net/c250.jpg',
        artist: 'Gnarls Barkley',
        title: 'Crazy',
        album: 'St. Elsewhere',
        score: wrongScore,
      },
    ];

    const ranked = deduplicateAndRankCandidates(candidates, 6);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].id).toBe('1');
  });

  it('decodes HTML entities and simplifies messy track titles for fallback queries', () => {
    expect(cleanSearchQueryText('Cryin&#039; &amp; Friends')).toBe("Cryin' & Friends");
    expect(
      buildSimplifiedSearchQuery({
        artist: 'Aerosmith feat. Run DMC',
        title: "04. Aerosmith - Cryin' (Official Video) [320kbps]",
        album: 'Get A Grip',
      }),
    ).toEqual({
      artist: 'Aerosmith',
      title: "Cryin'",
      album: '',
    });
  });
});

describe('client coverSearch caching & concurrency', () => {
  afterEach(() => {
    clearCoverCaches();
    vi.restoreAllMocks();
  });

  it('caches repeated cover searches and image fetches within a session', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith('/api/cover-search')) {
        return Response.json({
          query: 'Aerosmith - Crazy',
          candidates: [
            {
              id: 'itunes:1',
              source: 'itunes',
              imageUrl: 'https://is1-ssl.mzstatic.com/600x600bb.jpg',
              previewUrl: 'https://is1-ssl.mzstatic.com/300x300bb.jpg',
              artist: 'Aerosmith',
              title: 'Crazy',
              album: 'Get A Grip',
              score: 98,
            },
          ],
        });
      }
      return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), {
        headers: { 'Content-Type': 'image/jpeg' },
      });
    });

    vi.stubGlobal('fetch', mockFetch);

    const [first, second] = await Promise.all([
      searchCoverCandidates({ artist: 'Aerosmith', title: 'Crazy' }),
      searchCoverCandidates({ artist: 'aerosmith', title: 'crazy' }),
    ]);
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const img1 = await fetchCoverImageBytes('https://is1-ssl.mzstatic.com/600x600bb.jpg');
    const img2 = await fetchCoverImageBytes('https://is1-ssl.mzstatic.com/600x600bb.jpg');
    expect(img1.bytes).toEqual(img2.bytes);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('bounds parallel task execution to concurrency limit', async () => {
    let active = 0;
    let peak = 0;
    await runWithConcurrency([1, 2, 3, 4, 5, 6], 2, async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 15));
      active -= 1;
    });
    expect(peak).toBeLessThanOrEqual(2);
  });

  it('falls back to filename parsing when crooked tag lookup yields zero candidates', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(urlStr, 'http://localhost');
      const title = parsed.searchParams.get('title') || '';
      if (title.toLowerCase() === 'cryin') {
        return Response.json({
          query: 'aerosmith - cryin',
          candidates: [
            {
              id: 'deezer:431988817',
              source: 'deezer',
              imageUrl: 'https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg',
              previewUrl: 'https://cdn-images.dzcdn.net/images/cover/abc/250x250.jpg',
              artist: 'Aerosmith',
              title: "Cryin'",
              album: 'Get A Grip',
              score: 97,
            },
          ],
        });
      }
      return Response.json({ query: 'fallback', candidates: [] });
    });

    vi.stubGlobal('fetch', mockFetch);

    const result = await searchCoverWithFallback({
      artist: 'Aerosmith',
      title: 'Track_04_corrupted_tag',
      originalFilename: 'aerosmith-cryin.mp3',
    });

    expect(result.usedFallback).toBe(true);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].album).toBe('Get A Grip');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('fetches and caches the bundled default cover asset', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      expect(urlStr).toBe(DEFAULT_COVER_PATH);
      return new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46]), {
        headers: { 'Content-Type': 'image/webp' },
      });
    });

    vi.stubGlobal('fetch', mockFetch);

    const first = await fetchDefaultCoverBytes();
    const second = await fetchDefaultCoverBytes();
    expect(first.mimeType).toBe('image/webp');
    expect(Array.from(first.bytes)).toEqual([0x52, 0x49, 0x46, 0x46]);
    expect(second.bytes).toEqual(first.bytes);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
