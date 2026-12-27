import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  handleCoverImageProxyRequest,
  handleCoverSearchRequest,
} from './functions/_lib/coverProviders.ts';

async function writeWebResponse(webResponse: Response, res: ServerResponse): Promise<void> {
  res.statusCode = webResponse.status;
  webResponse.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const arrayBuffer = await webResponse.arrayBuffer();
  res.end(Buffer.from(arrayBuffer));
}

/**
 * Serves Cloudflare Pages `/api/cover-search` and `/api/cover-image` directly inside
 * Vite dev server so local testing only requires `npm run dev`.
 */
function localCoverApiDevPlugin(): Plugin {
  return {
    name: 'local-cover-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const rawUrl = req.url || '';
        if (!rawUrl.startsWith('/api/cover-search') && !rawUrl.startsWith('/api/cover-image')) {
          next();
          return;
        }

        try {
          const reqUrl = new URL(rawUrl, 'http://localhost');
          const webRes = rawUrl.startsWith('/api/cover-search')
            ? await handleCoverSearchRequest(reqUrl)
            : await handleCoverImageProxyRequest(reqUrl);
          await writeWebResponse(webRes, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Internal dev API error',
            }),
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localCoverApiDevPlugin()],
});
