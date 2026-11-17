/**
 * Contrato de quem fornece a cena de um filme. O jogo só conhece esta
 * interface: para trocar trailer por outra fonte (clipes próprios, stills,
 * um serviço de streaming), basta um novo provedor registrado em ./index.ts.
 */

/** Referência serializável da cena. Viaja pela rede na Batalha. */
export type SceneRef =
  // Padrão: quadros estáticos do próprio filme, espalhados pela duração dele.
  | { provider: 'quadros'; quadros: string[]; duracao: number }
  // Alternativa: trailer do YouTube (VITE_CENA=trailer).
  | { provider: 'youtube'; keys: string[] }
  // Demonstração sem TMDB.
  | { provider: 'simulada'; id: number };

export interface SceneHandle {
  /** Duração total em segundos. O seletor de tempo cobre de 0 até aqui. */
  readonly duration: number;
  /** A referência que de fato carregou (ex.: o trailer que funcionou). */
  readonly resolved: SceneRef;
  /** true quando a cena é um quadro parado: fica na tela, não há o que rever. */
  readonly still?: boolean;
  /**
   * Para cenas em quadros: o intervalo de tempo que mostra o mesmo quadro
   * que `t`. Serve para impedir que duas chances caiam na mesma imagem.
   */
  segment?(t: number): { de: number; ate: number };
  /**
   * Mostra a cena em `start`: um quadro parado ou `length` segundos de vídeo
   * que congelam no fim. `onStart` dispara quando a imagem aparece de verdade
   * (para a revelação). Rejeita com CenaIndisponivel se não carregar.
   */
  playClip(start: number, length: number, onStart?: () => void): Promise<void>;
  stop(): void;
  destroy(): void;
}

export interface SceneProvider {
  readonly id: SceneRef['provider'];
  /** Monta a cena dentro de `container` e resolve quando a duração é conhecida. */
  mount(container: HTMLElement, ref: SceneRef): Promise<SceneHandle>;
}

export class CenaIndisponivel extends Error {
  constructor(motivo: string) {
    super(`Cena indisponível: ${motivo}`);
    this.name = 'CenaIndisponivel';
  }
}

/** Trecho mostrado a cada revelação quando a cena é vídeo, em segundos. */
export const CLIPE = 4;
