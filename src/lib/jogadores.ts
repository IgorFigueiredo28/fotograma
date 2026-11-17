/** Cor de jogador pelo índice (0 a 7). As oito cores estão em index.css. */
export const corDoJogador = (indice: number) => `var(--jogador-${(indice % 8) + 1})`;
