const dois = (n: number) => String(n).padStart(2, '0');

export function partes(segundos: number) {
  const t = Math.max(0, Math.floor(segundos));
  return { h: Math.floor(t / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

/** hh:mm:ss */
export function timecode(segundos: number): string {
  const { h, m, s } = partes(segundos);
  return `${dois(h)}:${dois(m)}:${dois(s)}`;
}

/** Texto para leitores de tela: "47 min 12 s". */
export function falado(segundos: number): string {
  const { h, m, s } = partes(segundos);
  const pedacos: string[] = [];
  if (h) pedacos.push(`${h} h`);
  if (h || m) pedacos.push(`${m} min`);
  pedacos.push(`${s} s`);
  return pedacos.join(' ');
}

/** mm:ss a partir de milissegundos. */
export function relogio(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${dois(Math.floor(t / 60))}:${dois(t % 60)}`;
}

/** "ação, drama e crime" */
export function lista(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** Tira acentos e caixa para comparar títulos. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
