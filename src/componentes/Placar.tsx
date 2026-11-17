import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

interface FileiraProps {
  meta: number;
  pontos: number;
  /** Cor do jogador. No jogo solo, a cor dos pontos é --legenda. */
  cor?: string;
  lider?: boolean;
  className?: string;
}

/**
 * A meta como uma fileira de fotogramas: um por ponto necessário.
 * Cada ponto acende um fotograma com um único flash; mudar a meta faz a
 * fileira crescer ou encolher em 200 ms.
 */
export function Fileira({ meta, pontos, cor = 'var(--legenda)', lider = false, className = '' }: FileiraProps) {
  const anterior = useRef(pontos);
  const [novo, setNovo] = useState(-1);

  useEffect(() => {
    const ganhou = pontos > anterior.current;
    anterior.current = pontos;
    if (!ganhou) return;
    setNovo(pontos - 1);
    const t = setTimeout(() => setNovo(-1), 600);
    return () => clearTimeout(t);
  }, [pontos]);

  const largura = meta <= 10 ? 14 : meta <= 14 ? 11 : 8;

  return (
    <span
      role="img"
      aria-label={`${pontos} de ${meta} pontos`}
      className={`inline-flex items-center gap-[3px] ${className}`}
      style={{ '--cor': cor } as CSSProperties}
    >
      <AnimatePresence initial={false}>
        {Array.from({ length: meta }, (_, i) => (
          <motion.span
            key={i}
            className="ponto"
            data-aceso={i < pontos}
            data-lider={lider}
            data-novo={i === novo}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: largura, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          />
        ))}
      </AnimatePresence>
    </span>
  );
}

/** Placar do cabeçalho: "meta 3/5" e a fileira. */
export function PlacarMeta({ meta, pontos, cor }: { meta: number; pontos: number; cor?: string }) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span className="text-sussurro">
        meta{' '}
        <span className="cifra text-lg" style={{ color: cor ?? 'var(--legenda)' }}>
          {Math.min(pontos, meta)}/{meta}
        </span>
      </span>
      {/* Metas longas não cabem ao lado do nome em telas estreitas; o número basta. */}
      <Fileira
        meta={meta}
        pontos={pontos}
        cor={cor}
        className={meta > 8 ? 'max-[480px]:hidden' : ''}
      />
    </div>
  );
}

export interface Raia {
  id: string;
  nome: string;
  cor: string;
  pontos: number;
  apagado?: boolean;
  nota?: string;
}

/** Na Batalha: uma fileira por jogador, empilhadas como raias. */
export function Raias({ raias, meta, euId }: { raias: Raia[]; meta: number; euId?: string }) {
  const maior = Math.max(0, ...raias.map((r) => r.pontos));
  return (
    <ul className="divide-y divide-penumbra border-y border-penumbra">
      {raias.map((r) => (
        <li
          key={r.id}
          className={`flex min-h-12 items-center gap-3 py-2 ${r.apagado ? 'opacity-50' : ''}`}
        >
          <span className="w-24 shrink-0 truncate font-semibold sm:w-36" style={{ color: r.cor }}>
            {r.nome}
            {r.id === euId && <span className="font-medium text-sussurro"> (você)</span>}
          </span>
          <Fileira meta={meta} pontos={r.pontos} cor={r.cor} lider={maior > 0 && r.pontos === maior} />
          <span className="ml-auto flex items-baseline gap-3">
            {r.nota && <span className="hidden text-xs text-sussurro sm:inline">{r.nota}</span>}
            <span className="cifra w-6 text-right text-lg" style={{ color: r.cor }}>
              {r.pontos}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}