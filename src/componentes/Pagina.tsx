import type { ReactNode } from 'react';
import type { Rota } from '../lib/rota';

const MODOS: { modo: Rota['modo']; nome: string; href: string }[] = [
  { modo: 'diario', nome: 'Diário', href: '#/diario' },
  { modo: 'batalha', nome: 'Batalha', href: '#/batalha' },
  { modo: 'treino', nome: 'Treino', href: '#/treino' },
];

interface Props {
  modo: Rota['modo'];
  /** Canto direito do cabeçalho: o placar da meta. */
  direita?: ReactNode;
  children: ReactNode;
}

/** Cabeçalho mais coluna central de até 960 px. */
export function Pagina({ modo, direita, children }: Props) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-[960px] flex-wrap items-center gap-x-8 px-4 pt-3 sm:pt-5">
        <a href="#/diario" className="titulo py-2 text-lg text-feixe sm:text-xl">
          Fotograma
        </a>
        <nav aria-label="Modos de jogo" className="order-3 flex w-full gap-6 sm:order-none sm:w-auto">
          {MODOS.map((m) => (
            <a
              key={m.modo}
              href={m.href}
              aria-current={m.modo === modo ? 'page' : undefined}
              className={`flex min-h-12 items-center font-semibold transition-colors ${
                m.modo === modo ? 'text-feixe' : 'text-sussurro hover:text-feixe'
              }`}
            >
              {m.nome}
            </a>
          ))}
        </nav>
        <div className="ml-auto">{direita}</div>
      </header>
      <main className="mx-auto w-full max-w-[960px] px-4 pb-36 pt-2 sm:pb-16 sm:pt-4">
        {children}
      </main>
    </div>
  );
}

/** Aviso discreto de que os filmes vêm dos mocks. */
export function NotaDemonstracao() {
  return (
    <p className="mt-10 max-w-[62ch] text-xs text-sussurro">
      Modo demonstração: sem chave do TMDB, as cenas são simuladas e mostram pistas em texto.
      Defina TMDB_API_KEY no servidor para jogar com quadros dos filmes.
    </p>
  );
}
