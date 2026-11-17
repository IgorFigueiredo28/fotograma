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
  /** Tentativas por jogador a cada rodada (1 a 6). */
  tentativas: number;
  /** Segundos por rodada. */
  tempo: number;
}

export interface PalpiteFeito {
  jogador: string;
  titlePt: string;
  titleEn: string;
  certo: boolean;
}

export interface Resultado {
  /** Quem acertou primeiro, ou null se ninguém acertou. */
  vencedor: string | null;
  /** Quem levou o ponto: o vencedor ou, sem acerto, o projecionista. */
  pontoPara: string;
  motivo: 'acerto' | 'tempo' | 'tentativas';
  filme: Movie;
}

export interface Rodada {
  n: number;
  projecionista: string;
  /** Preenchida quando o projecionista libera a cena. */
  cena: { ref: SceneRef; t: number } | null;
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
  | { tipo: 'liberar'; de: string; t: number; ref: SceneRef }
  | { tipo: 'palpite'; de: string; filme: MovieLite }
  | { tipo: 'indisponivel'; de: string }
  // do anfitrião para a sala
  | { tipo: 'estado'; estado: EstadoSala }
  | { tipo: 'filme'; para: string; rodada: number; filme: Movie }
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
  tentativas: 3,
  tempo: 45,
};
