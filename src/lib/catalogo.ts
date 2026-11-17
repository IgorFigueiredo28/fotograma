import { catalogoMock } from './mocks';
import type { Catalogo, Colecao, Genero, Movie, MovieLite, PaginaDeFilmes } from './tipos';

type Params = Record<string, string | number | undefined>;

async function chamar<T>(op: string, params: Params = {}, sinal?: AbortSignal): Promise<T> {
  const q = new URLSearchParams({ op });
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') q.set(k, String(v));
  }
  const r = await fetch(`/api/tmdb?${q}`, { signal: sinal });
  if (!r.ok) throw new Error(`Catálogo respondeu ${r.status}`);
  return (await r.json()) as T;
}

const filmes = new Map<number, Promise<Movie>>();
const paginas = new Map<string, Promise<PaginaDeFilmes>>();

type FilmeDoProxy = Omit<Movie, 'cena'> & { trailers: string[] };

const catalogoTmdb: Catalogo = {
  modo: 'tmdb',

  buscar(q, sinal) {
    return chamar<MovieLite[]>('buscar', { q }, sinal);
  },

  filme(id) {
    let p = filmes.get(id);
    if (!p) {
      p = chamar<FilmeDoProxy>('filme', { id }).then(({ trailers, ...f }) => ({
        ...f,
        cena: trailers.length ? { provider: 'youtube' as const, keys: trailers } : null,
      }));
      filmes.set(id, p);
      p.catch(() => filmes.delete(id));
    }
    return p;
  },

  descobrir(f, pagina = 1) {
    const params: Params = {
      generos: f.generos?.join(','),
      anoMin: f.anoMin,
      anoMax: f.anoMax,
      notaMin: f.notaMin,
      votosMin: f.votosMin,
      pagina,
    };
    const chave = JSON.stringify(params);
    let p = paginas.get(chave);
    if (!p) {
      p = chamar<PaginaDeFilmes>('descobrir', params);
      paginas.set(chave, p);
      p.catch(() => paginas.delete(chave));
    }
    return p;
  },

  generos() {
    return chamar<Genero[]>('generos');
  },

  buscarColecoes(q, sinal) {
    return chamar<Colecao[]>('colecoes', { q }, sinal);
  },

  colecao(id) {
    return chamar<MovieLite[]>('colecao', { id });
  },
};

let escolhido: Promise<Catalogo> | null = null;

/**
 * Decide uma vez por sessão de onde vêm os filmes: do proxy do TMDB, se ele
 * responder com chave configurada, ou dos mocks.
 */
export function obterCatalogo(): Promise<Catalogo> {
  escolhido ??= (async () => {
    if (import.meta.env.VITE_USAR_MOCKS === '1') return catalogoMock;
    try {
      const r = await fetch('/api/tmdb?op=ping');
      if (r.ok && ((await r.json()) as { ok?: boolean }).ok) return catalogoTmdb;
    } catch {
      // sem proxy (hospedagem estática) ou sem rede
    }
    return catalogoMock;
  })();
  return escolhido;
}
