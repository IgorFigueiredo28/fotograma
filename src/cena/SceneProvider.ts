/**
 * Contrato de quem fornece a cena de um filme. O jogo só conhece esta
 * interface: para trocar trailer por outra fonte (clipes próprios, stills,
 * um serviço de streaming), basta um novo provedor registrado em ./index.ts.
 */

/** Referência serializável da cena. Viaja pela rede na Batalha. */
export type SceneRef =
  | { provider: 'youtube'; keys: string[] }
  | { provider: 'simulada'; id: number };

export interface SceneHandle {
  /** Duração total em segundos. O seletor de tempo cobre de 0 até aqui. */
  readonly duration: number;
  /** A referência que de fato carregou (ex.: o trailer que funcionou). */
  readonly resolved: SceneRef;
  /**
   * Mostra `length` segundos a partir de `start` e congela no último quadro.
   * `onStart` dispara quando a imagem começa de verdade (para a revelação).
   * Rejeita com CenaIndisponivel se o vídeo não tocar.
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

/** Trecho mostrado a cada revelação, em segundos. */
export const CLIPE = 4;
