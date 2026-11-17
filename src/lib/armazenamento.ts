import { useCallback, useState } from 'react';
import type { MovieLite } from './tipos';

export function ler<T>(chave: string, padrao: T, onde: Storage = localStorage): T {
  try {
    const bruto = onde.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}

export function gravar(chave: string, valor: unknown, onde: Storage = localStorage): void {
  try {
    onde.setItem(chave, JSON.stringify(valor));
  } catch {
    // armazenamento cheio ou bloqueado: o jogo segue sem persistir
  }
}

const limitar = (n: number) => Math.min(20, Math.max(1, Math.round(n)));

/** Meta de pontos escolhida pelo jogador, lembrada entre visitas. */
export function useMeta(): [number, (n: number) => void] {
  const [meta, setMeta] = useState(() => limitar(ler('fotograma:meta', 5)));
  const mudar = useCallback((n: number) => {
    const valor = limitar(n);
    setMeta(valor);
    gravar('fotograma:meta', valor);
  }, []);
  return [meta, mudar];
}

/* Diário */

export interface RegistroDia {
  data: string;
  id: number;
  titlePt: string;
  titleEn: string;
  acertou: boolean;
  chance: number;
}

export interface Andamento {
  data: string;
  id: number;
  /** Quantos candidatos do dia foram pulados por vídeo indisponível. */
  pulo: number;
  tempos: number[];
  palpites: MovieLite[];
}

export interface DiarioSalvo {
  historico: RegistroDia[];
  sequencia: number;
  melhor: number;
  /** Pontos somados rumo à meta e dias jogados nesse ciclo. */
  ciclo: { pontos: number; dias: number };
  andamento: Andamento | null;
}

const DIARIO = 'fotograma:diario';

export function lerDiario(): DiarioSalvo {
  const salvo = ler<Partial<DiarioSalvo>>(DIARIO, {});
  return {
    historico: salvo.historico ?? [],
    sequencia: salvo.sequencia ?? 0,
    melhor: salvo.melhor ?? 0,
    ciclo: salvo.ciclo ?? { pontos: 0, dias: 0 },
    andamento: salvo.andamento ?? null,
  };
}

export function gravarDiario(d: DiarioSalvo): void {
  gravar(DIARIO, { ...d, historico: d.historico.slice(-120) });
}

/* Treino */

export function lerRecordes(): Record<string, number> {
  return ler<Record<string, number>>('fotograma:treino', {});
}

export function gravarRecordes(r: Record<string, number>): void {
  gravar('fotograma:treino', r);
}

/* Perfil da Batalha */

export interface Perfil {
  id: string;
  nome: string;
}

/** O id vive na aba (sessionStorage) para que duas abas sejam dois jogadores. */
export function lerPerfil(): Perfil {
  let id = ler<string>('fotograma:id', '', sessionStorage);
  if (!id) {
    id = crypto.randomUUID().slice(0, 8);
    gravar('fotograma:id', id, sessionStorage);
  }
  return { id, nome: ler<string>('fotograma:nome', '') };
}

export function gravarNome(nome: string): void {
  gravar('fotograma:nome', nome);
}
