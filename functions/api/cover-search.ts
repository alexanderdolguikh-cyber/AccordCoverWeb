import { handleCoverSearchRequest } from '../_lib/coverProviders';

export const onRequestGet: PagesFunction = async ({ request }) => {
  const url = new URL(request.url);
  const cache = (caches as unknown as { default?: Cache }).default;

  if (cache) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }

  const response = await handleCoverSearchRequest(url);
  const isNoStore = response.headers.get('Cache-Control')?.includes('no-store');
  if (cache && response.ok && !isNoStore) {
    await cache.put(request, response.clone());
  }
  return response;
};
