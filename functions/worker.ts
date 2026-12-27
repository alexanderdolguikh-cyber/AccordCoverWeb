import {
  handleCoverImageProxyRequest,
  handleCoverSearchRequest,
} from './_lib/coverProviders';

export interface Env {
  ASSETS: Fetcher;
}

async function withEdgeCache(
  request: Request,
  ctx: ExecutionContext,
  producer: () => Promise<Response>,
): Promise<Response> {
  const cache = (caches as unknown as { default?: Cache }).default;
  if (cache) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }

  const response = await producer();
  const isNoStore = response.headers.get('Cache-Control')?.includes('no-store');
  if (cache && response.ok && !isNoStore) {
    ctx.waitUntil(cache.put(request, response.clone()));
  }
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        service: 'accord-cover-web',
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === '/api/cover-search' && request.method === 'GET') {
      return withEdgeCache(request, ctx, () => handleCoverSearchRequest(url));
    }

    if (url.pathname === '/api/cover-image' && request.method === 'GET') {
      return withEdgeCache(request, ctx, () => handleCoverImageProxyRequest(url));
    }

    return env.ASSETS.fetch(request);
  },
};
