import type { SceneRef } from '../cena/SceneProvider';

/** O mínimo para listar e comparar um filme. */
export interface MovieLite {
  id: number;
  titlePt: string;
  titleEn: string;
  year: number | null;
}

export interface Movie extends MovieLite {
  overview: string;
  genres: string[];
  director: string;
  poster: string | null;
  backdrop: string | null;
  /** Coletânea a que o filme pertence (Velozes e Furiosos, Matrix), se houver. */
  colecao: Colecao | null;
  /** De onde sai a cena. null quando o filme não tem quadros jogáveis. */
  cena: SceneRef | null;
}

export interface Genero {
  id: number;
  nome: string;
}

export interface Colecao {
  id: number;
  nome: string;
}

export interface Filtros {
  generos?: number[];
  anoMin?: number;
  anoMax?: number;
  notaMin?: number;
  votosMin?: number;
}

export interface PaginaDeFilmes {
  filmes: MovieLite[];
  totalPaginas: number;
}

export interface Catalogo {
  modo: 'tmdb' | 'mock';
  buscar(q: string, sinal?: AbortSignal): Promise<MovieLite[]>;
  filme(id: number): Promise<Movie>;
  descobrir(filtros: Filtros, pagina?: number): Promise<PaginaDeFilmes>;
  generos(): Promise<Genero[]>;
  buscarColecoes(q: string, sinal?: AbortSignal): Promise<Colecao[]>;
  colecao(id: number): Promise<MovieLite[]>;
}
