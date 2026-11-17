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

/**
 * A chave do Supabase vai para o navegador, então só pode ser a anon (ou
 * publishable). Se alguém colar a service_role ou a secret, ela não entra
 * no bundle e o build avisa.
 */
function chavePublica(chave: string): string {
  if (!chave) return '';
  let secreta = chave.startsWith('sb_secret_');
  try {
    const corpo = JSON.parse(Buffer.from(chave.split('.')[1] ?? '', 'base64url').toString());
    if (corpo.role === 'service_role') secreta = true;
  } catch {
    // não é um JWT: chave no formato novo
  }
  if (secreta) {
    console.warn(
      '\n[fotograma] A chave do Supabase configurada é secreta (service_role). ' +
        'Ela NÃO foi incluída no site. Use a anon ou a publishable key.\n',
    );
    return '';
  }
  return chave;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Aceita os nomes do .env.example e os nomes curtos usados no painel da Vercel.
  const supabaseUrl = env.VITE_SUPABASE_URL || env.supabase_url || env.SUPABASE_URL || '';
  const supabaseChave = chavePublica(
    env.VITE_SUPABASE_ANON_KEY || env.supabase || env.SUPABASE || env.SUPABASE_ANON_KEY || '',
  );
  return {
    plugins: [react(), tailwindcss(), proxyTmdb(env.TMDB_API_KEY || undefined)],
    define: {
      __SUPABASE_URL__: JSON.stringify(supabaseUrl.trim()),
      __SUPABASE_CHAVE__: JSON.stringify(supabaseChave.trim()),
    },
  };
});
