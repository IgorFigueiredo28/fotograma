/**
 * Proxy do TMDB. Roda só no servidor: em produção como função serverless
 * (api/tmdb.ts) e em desenvolvimento como middleware do Vite.
 *
 * Não é um proxy aberto. Cada operação monta a própria chamada e devolve
 * só os campos que o jogo usa, sempre com título em pt-BR e en-US.
 */

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';

export interface RespostaProxy {
  status: number;
  body: unknown;
  /** Segundos de cache na borda, quando fizer sentido. */
  cache?: number;
}

interface FilmeTmdb {
  id: number;
  title?: string;
  original_title?: string;
  original_language?: string;
  release_date?: string;
  popularity?: number;
  vote_count?: number;
}

interface Lista {
  results?: FilmeTmdb[];
  total_pages?: number;
}

type Params = Record<string, string | number | undefined>;

class ErroTmdb extends Error {
  constructor(public status: number) {
    super(`TMDB respondeu ${status}`);
  }
}

async function tmdb<T>(chave: string, caminho: string, params: Params = {}): Promise<T> {
  const url = new URL(BASE + caminho);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { accept: 'application/json' };
  // Token v4 (JWT) vai no cabeçalho; chave v3 vai na query.
  if (chave.startsWith('eyJ')) headers.authorization = `Bearer ${chave}`;
  else url.searchParams.set('api_key', chave);
  const r = await fetch(url, { headers });
  if (!r.ok) throw new ErroTmdb(r.status);
  return (await r.json()) as T;
}

const ano = (data?: string) => (data && data.length >= 4 ? Number(data.slice(0, 4)) : null);

function inteiro(v: string | null, min: number, max: number): number | undefined {
  if (v === null || v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function decimal(v: string | null, min: number, max: number): number | undefined {
  if (v === null || v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

function resumo(pt: FilmeTmdb, en?: FilmeTmdb) {
  return {
    id: pt.id,
    titlePt: pt.title || pt.original_title || '',
    titleEn: en?.title || pt.original_title || pt.title || '',
    year: ano(pt.release_date),
  };
}

/** Junta a mesma lista pedida em pt-BR e en-US, casando por id. */
function juntar(pt: FilmeTmdb[], en: FilmeTmdb[]) {
  const porId = new Map(en.map((f) => [f.id, f]));
  const vistos = new Set<number>();
  const saida: ReturnType<typeof resumo>[] = [];
  for (const f of pt) {
    vistos.add(f.id);
    saida.push(resumo(f, porId.get(f.id)));
  }
  // O que só apareceu na lista em inglês entra com o título que houver.
  for (const f of en) {
    if (!vistos.has(f.id)) saida.push(resumo(f, f));
  }
  return saida;
}

async function nasDuasLinguas(chave: string, caminho: string, params: Params) {
  const [pt, en] = await Promise.all([
    tmdb<Lista>(chave, caminho, { ...params, language: 'pt-BR' }),
    tmdb<Lista>(chave, caminho, { ...params, language: 'en-US' }),
  ]);
  return { pt, en };
}

async function buscar(chave: string, p: URLSearchParams): Promise<RespostaProxy> {
  const q = (p.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return { status: 200, body: [] };
  const { pt, en } = await nasDuasLinguas(chave, '/search/movie', {
    query: q,
    include_adult: 'false',
    page: 1,
  });
  const popularidade = new Map<number, number>();
  for (const f of [...(pt.results ?? []), ...(en.results ?? [])]) {
    popularidade.set(f.id, f.popularity ?? 0);
  }
  const itens = juntar(pt.results ?? [], en.results ?? [])
    .filter((f) => f.titlePt)
    .sort((a, b) => (popularidade.get(b.id) ?? 0) - (popularidade.get(a.id) ?? 0))
    .slice(0, 8);
  return { status: 200, body: itens, cache: 3600 };
}

async function descobrir(chave: string, p: URLSearchParams): Promise<RespostaProxy> {
  const generos = (p.get('generos') ?? '')
    .split(',')
    .map((g) => Number(g))
    .filter((g) => Number.isInteger(g) && g > 0)
    .slice(0, 20);
  const anoMin = inteiro(p.get('anoMin'), 1880, 2100);
  const anoMax = inteiro(p.get('anoMax'), 1880, 2100);
  const hoje = new Date().toISOString().slice(0, 10);
  const ate = anoMax ? `${anoMax}-12-31` : hoje;
  const { pt, en } = await nasDuasLinguas(chave, '/discover/movie', {
    include_adult: 'false',
    include_video: 'false',
    sort_by: 'vote_count.desc',
    'vote_count.gte': inteiro(p.get('votosMin'), 0, 50000) ?? 300,
    'vote_average.gte': decimal(p.get('notaMin'), 0, 10),
    'primary_release_date.gte': anoMin ? `${anoMin}-01-01` : undefined,
    'primary_release_date.lte': ate < hoje ? ate : hoje,
    with_genres: generos.length ? generos.join('|') : undefined,
    page: inteiro(p.get('pagina'), 1, 500) ?? 1,
  });
  return {
    status: 200,
    body: {
      filmes: juntar(pt.results ?? [], en.results ?? []).filter((f) => f.year),
      totalPaginas: Math.min(pt.total_pages ?? 1, 500),
    },
    cache: 21600,
  };
}

interface DetalheTmdb extends FilmeTmdb {
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genres?: { id: number; name: string }[];
  runtime?: number | null;
  belongs_to_collection?: { id: number; name: string } | null;
  videos?: { results?: { key: string; site: string; type: string; official?: boolean }[] };
  images?: {
    backdrops?: {
      file_path: string;
      iso_639_1: string | null;
      aspect_ratio: number;
      width: number;
      vote_average: number;
    }[];
  };
  credits?: { crew?: { job: string; name: string }[] };
  translations?: {
    translations?: { iso_639_1: string; data?: { title?: string; overview?: string } }[];
  };
}

async function filme(chave: string, p: URLSearchParams): Promise<RespostaProxy> {
  const id = inteiro(p.get('id'), 1, 99999999);
  if (!id) return { status: 400, body: { erro: 'id_invalido' } };
  const d = await tmdb<DetalheTmdb>(chave, `/movie/${id}`, {
    language: 'pt-BR',
    append_to_response: 'videos,credits,translations,images',
    include_video_language: 'pt,en,null',
    // Só imagens sem idioma: são as fotos do filme sem título nem logotipo.
    include_image_language: 'null',
  });
  // Quadros do próprio filme, em 16:9. Os mais bem avaliados primeiro.
  const quadros = (d.images?.backdrops ?? [])
    .filter(
      (b) => b.iso_639_1 === null && b.width >= 1280 && Math.abs(b.aspect_ratio - 16 / 9) < 0.03,
    )
    .sort((a, b) => b.vote_average - a.vote_average)
    .slice(0, 24)
    .map((b) => b.file_path);
  const ingles = d.translations?.translations?.find((t) => t.iso_639_1 === 'en')?.data;
  const peso = (tipo: string) => (tipo === 'Trailer' ? 0 : tipo === 'Teaser' ? 1 : 2);
  const trailers = (d.videos?.results ?? [])
    .filter((v) => v.site === 'YouTube' && ['Trailer', 'Teaser'].includes(v.type))
    .sort((a, b) => peso(a.type) - peso(b.type) || Number(b.official) - Number(a.official))
    .map((v) => v.key)
    .slice(0, 3);
  const direcao = (d.credits?.crew ?? [])
    .filter((c) => c.job === 'Director')
    .map((c) => c.name);
  return {
    status: 200,
    body: {
      id: d.id,
      titlePt: d.title || d.original_title || '',
      titleEn: ingles?.title || d.original_title || d.title || '',
      year: ano(d.release_date),
      overview: d.overview || ingles?.overview || '',
      genres: (d.genres ?? []).map((g) => g.name),
      director: direcao.join(' e '),
      poster: d.poster_path ? `${IMG}/w342${d.poster_path}` : null,
      backdrop: d.backdrop_path ? `${IMG}/w1280${d.backdrop_path}` : null,
      runtime: d.runtime || null,
      colecao: d.belongs_to_collection
        ? { id: d.belongs_to_collection.id, nome: d.belongs_to_collection.name }
        : null,
      quadros,
      trailers,
    },
    cache: 86400,
  };
}

async function colecoes(chave: string, p: URLSearchParams): Promise<RespostaProxy> {
  const q = (p.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return { status: 200, body: [] };
  const r = await tmdb<{ results?: { id: number; name: string }[] }>(chave, '/search/collection', {
    query: q,
    language: 'pt-BR',
    include_adult: 'false',
    page: 1,
  });
  return {
    status: 200,
    body: (r.results ?? []).slice(0, 8).map((c) => ({ id: c.id, nome: c.name })),
    cache: 3600,
  };
}

async function colecao(chave: string, p: URLSearchParams): Promise<RespostaProxy> {
  const id = inteiro(p.get('id'), 1, 99999999);
  if (!id) return { status: 400, body: { erro: 'id_invalido' } };
  const [pt, en] = await Promise.all([
    tmdb<{ parts?: FilmeTmdb[] }>(chave, `/collection/${id}`, { language: 'pt-BR' }),
    tmdb<{ parts?: FilmeTmdb[] }>(chave, `/collection/${id}`, { language: 'en-US' }),
  ]);
  const hoje = new Date().toISOString().slice(0, 10);
  const lancados = (pt.parts ?? []).filter((f) => f.release_date && f.release_date <= hoje);
  return { status: 200, body: juntar(lancados, en.parts ?? []).filter((f) => f.year), cache: 86400 };
}

async function generos(chave: string): Promise<RespostaProxy> {
  const r = await tmdb<{ genres?: { id: number; name: string }[] }>(chave, '/genre/movie/list', {
    language: 'pt-BR',
  });
  return {
    status: 200,
    body: (r.genres ?? []).map((g) => ({ id: g.id, nome: g.name })),
    cache: 604800,
  };
}

export async function responderTmdb(
  p: URLSearchParams,
  chave: string | undefined,
): Promise<RespostaProxy> {
  // O cliente pergunta uma vez se há chave; sem ela, passa a usar os mocks.
  if (p.get('op') === 'ping') return { status: 200, body: { ok: Boolean(chave) } };
  if (!chave) return { status: 501, body: { erro: 'sem_chave' } };
  try {
    switch (p.get('op')) {
      case 'buscar':
        return await buscar(chave, p);
      case 'descobrir':
        return await descobrir(chave, p);
      case 'filme':
        return await filme(chave, p);
      case 'colecoes':
        return await colecoes(chave, p);
      case 'colecao':
        return await colecao(chave, p);
      case 'generos':
        return await generos(chave);
      default:
        return { status: 400, body: { erro: 'operacao_desconhecida' } };
    }
  } catch (e) {
    const status = e instanceof ErroTmdb && e.status === 404 ? 404 : 502;
    return { status, body: { erro: 'tmdb_indisponivel' } };
  }
}
