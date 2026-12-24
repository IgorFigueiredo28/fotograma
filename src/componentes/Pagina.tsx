import type { ReactNode } from 'react';
import type { Rota } from '../lib/rota';
import logoTmdb from './logo-tmdb.svg';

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

/**
 * Cabeçalho, coluna central de até 960 px e rodapé com os créditos.
 * No celular o campo de palpite fica fixo na base da tela: só enquanto ele
 * existe a página reserva esse espaço, para não cobrir o rodapé.
 */
export function Pagina({ modo, direita, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col max-sm:has-[[role=combobox]]:pb-36">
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
      <main className="mx-auto w-full max-w-[960px] grow px-4 pb-10 pt-2 sm:pt-4">{children}</main>
      <Rodape />
    </div>
  );
}

/**
 * Atribuição que o TMDB exige de quem usa a API dele. A frase em inglês é a dos
 * termos de uso (https://www.themoviedb.org/api-terms-of-use, parágrafo 3) e
 * vai como está, sem tradução. O logo é o arquivo oficial: não pode mudar de
 * cor nem de proporção e precisa chamar menos atenção que o nome do jogo.
 */
function Rodape() {
  return (
    <footer className="mx-auto w-full max-w-[960px] px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="border-t border-penumbra text-xs text-sussurro sm:flex sm:items-center sm:gap-6">
        {/* Abre em outra aba para não derrubar a partida em andamento. */}
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noopener"
          aria-label="TMDB, abre em outra aba"
          className="flex min-h-12 w-fit shrink-0 items-center max-sm:scroll-mb-36"
        >
          <img src={logoTmdb} alt="TMDB" className="h-3 w-auto" />
        </a>
        <p>
          Créditos: dados e imagens dos filmes vêm do TMDB.
          <span lang="en" className="block">
            This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
            approved by TMDB.
          </span>
        </p>
      </div>
    </footer>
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
