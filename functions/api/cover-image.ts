import { handleCoverImageProxyRequest } from '../_lib/coverProviders';

export const onRequestGet: PagesFunction = async ({ request }) => {
  const url = new URL(request.url);
  const cache = (caches as unknown as { default?: Cache }).default;

  if (cache) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }

  const response = await handleCoverImageProxyRequest(url);
  if (cache && response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
};
