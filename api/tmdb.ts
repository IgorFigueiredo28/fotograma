import type { IncomingMessage, ServerResponse } from 'node:http';
// A extensão .js é necessária para o runtime ESM da Vercel.
import { responderTmdb } from '../server/tmdb.js';

/** Função serverless (Vercel). A chave vem de TMDB_API_KEY, no painel do projeto. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const r = await responderTmdb(url.searchParams, process.env.TMDB_API_KEY || undefined);
  res.statusCode = r.status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (r.status === 200 && r.cache) {
    res.setHeader('cache-control', `public, s-maxage=${r.cache}, stale-while-revalidate=86400`);
  }
  res.end(JSON.stringify(r.body));
}
