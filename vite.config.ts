import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { responderTmdb } from './server/tmdb.ts';

/**
 * Em `vite dev` e `vite preview`, /api/tmdb roda aqui mesmo, com a mesma
 * função que o serverless usa em produção. A chave nunca entra no bundle.
 */
function proxyTmdb(chave: string | undefined): Plugin {
  const tratar = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url || !req.url.startsWith('/api/tmdb')) return next();
    const url = new URL(req.url, 'http://localhost');
    const r = await responderTmdb(url.searchParams, chave);
    res.statusCode = r.status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(r.body));
  };
  return {
    name: 'fotograma-proxy-tmdb',
    configureServer(server) {
      server.middlewares.use(tratar);
    },
    configurePreviewServer(server) {
      server.middlewares.use(tratar);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), proxyTmdb(env.TMDB_API_KEY || undefined)],
  };
});
