import type { Catalogo, Movie, MovieLite } from './tipos';

/** Hash de texto para semente (xmur3). */
export function hash(texto: string): number {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i++) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Gerador determinístico entre 0 e 1 (mulberry32). */
export function semente(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar<T>(lista: readonly T[], rng: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Data local no formato AAAA-MM-DD. É a semente do Diário. */
export function dataLocal(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function diaAnterior(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  return dataLocal(new Date(a, m - 1, d - 1));
}

/** Quantas páginas dos filmes mais votados entram nos sorteios solo. */
const PAGINAS_CONHECIDAS = 25;

/**
 * Candidatos do dia, em ordem fixa para a data. O primeiro com cena jogável
 * é o filme do dia; os seguintes são reservas se o vídeo estiver indisponível.
 */
export async function candidatosDoDia(cat: Catalogo, data: string): Promise<MovieLite[]> {
  const rng = semente(hash(`fotograma:${data}`));
  const pagina = cat.modo === 'tmdb' ? 1 + Math.floor(rng() * PAGINAS_CONHECIDAS) : 1;
  const { filmes } = await cat.descobrir({ votosMin: 1500 }, pagina);
  return embaralhar(filmes, rng);
}

/** Sorteia um filme com cena jogável que ainda não saiu nesta sessão. */
export async function sortearFilme(cat: Catalogo, vistos: Set<number>): Promise<Movie> {
  for (let tentativa = 0; tentativa < 12; tentativa++) {
    const pagina = cat.modo === 'tmdb' ? 1 + Math.floor(Math.random() * PAGINAS_CONHECIDAS) : 1;
    const { filmes } = await cat.descobrir({ votosMin: 1500 }, pagina);
    let livres = filmes.filter((f) => !vistos.has(f.id));
    if (!livres.length && cat.modo === 'mock') {
      vistos.clear();
      livres = filmes;
    }
    if (!livres.length) continue;
    const escolhido = livres[Math.floor(Math.random() * livres.length)];
    vistos.add(escolhido.id);
    try {
      const completo = await cat.filme(escolhido.id);
      if (completo.cena) return completo;
    } catch {
      // tenta o próximo
    }
  }
  throw new Error('Nenhum filme com cena disponível.');
}
