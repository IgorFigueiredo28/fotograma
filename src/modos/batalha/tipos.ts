import type { SceneRef } from '../../cena';
import type { Colecao, Movie, MovieLite } from '../../lib/tipos';

export interface Jogador {
  id: string;
  nome: string;
  /** Índice da cor (0 a 7). */
  cor: number;
  pontos: number;
  online: boolean;
}

export interface Ajustes {
  meta: number;
  generos: number[];
  colecoes: Colecao[];
  /** Sortear só das coletâneas escolhidas, ignorando os outros filtros. */
  soColecoes: boolean;
  anoMin: number;
  anoMax: number;
  notaMin: number;
  /**
   * Vale acertar qualquer filme da mesma coletânea (palpitar Velozes e
   * Furiosos 9 quando é o 10). Desligado, só o filme exato conta.
   */
  acertoPorColetanea: boolean;
  /** Tentativas por jogador a cada rodada (1 a 6). O padrão é uma só. */
  tentativas: number;
  /** Segundos por rodada. */
  tempo: number;
}

export interface PalpiteFeito {
  jogador: string;
  /** Vazio quando o palpite está certo: a rodada continua e o título não pode vazar. */
  titlePt: string;
  titleEn: string;
  certo: boolean;
  /** Acertou por outro filme da mesma coletânea. */
  porColetanea: boolean;
}

export interface Resultado {
  /** Todos que acertaram, na ordem. Cada um marcou 1 ponto. */
  acertos: string[];
  /** A rodada acabou porque todos já tinham jogado ou porque o tempo acabou. */
  motivo: 'todos' | 'tempo';
  filme: Movie;
}

export interface Rodada {
  n: number;
  /**
   * Quem escolhe o momento nesta rodada (rodízio). Não sabe qual é o filme
   * e palpita junto com os outros.
   */
  projecionista: string;
  /** A cena do filme sorteado. Todos montam desde o começo da rodada. */
  ref: SceneRef;
  /** O momento escolhido. null até o quadro ser revelado. */
  t: number | null;
  /** Tentativas já usadas por jogador. */
  usadas: Record<string, number>;
  palpites: PalpiteFeito[];
  resultado: Resultado | null;
}

export type Fase = 'sala' | 'escolha' | 'cena' | 'resultado' | 'podio';

/** Estado completo da sala. Só o anfitrião o altera; os outros recebem cópias. */
export interface EstadoSala {
  codigo: string;
  host: string;
  fase: Fase;
  ajustes: Ajustes;
  jogadores: Jogador[];
  rodada: Rodada | null;
}

export type Msg =
  // de qualquer jogador para o anfitrião
  | { tipo: 'entrar'; jogador: { id: string; nome: string } }
  | { tipo: 'sair'; id: string }
  | { tipo: 'liberar'; de: string; t: number }
  | { tipo: 'palpite'; de: string; filme: MovieLite }
  | { tipo: 'indisponivel'; de: string }
  // do anfitrião para a sala
  | { tipo: 'estado'; estado: EstadoSala }
  | { tipo: 'recusa'; para: string; motivo: string }
  | { tipo: 'fim' };

export const MAX_JOGADORES = 8;
export const TEMPOS = [20, 30, 45, 60, 90];

export const AJUSTES_PADRAO: Ajustes = {
  meta: 5,
  generos: [],
  colecoes: [],
  soColecoes: false,
  anoMin: 1970,
  anoMax: new Date().getFullYear(),
  notaMin: 6.5,
  acertoPorColetanea: false,
  tentativas: 1,
  tempo: 45,
};
