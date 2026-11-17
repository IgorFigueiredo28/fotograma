import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';
import { hash } from '../lib/sorteio';
import { lista } from '../lib/tempo';
import type { Movie } from '../lib/tipos';
import { normalizar } from '../lib/tempo';

interface Props {
  filme: Movie;
  /** Frase do resultado (acertou, errou, quem pontuou). */
  situacao?: ReactNode;
  /** Botões e complementos depois da sinopse. */
  children?: ReactNode;
}

/**
 * Cartela de créditos que sobe sobre o palco no fim da rodada:
 * pôster à esquerda, títulos, ficha em lista de definição e sinopse.
 */
export function Creditos({ filme, situacao, children }: Props) {
  const reduz = useReducedMotion();
  const titulo = useRef<HTMLHeadingElement>(null);
  const mesmoTitulo = normalizar(filme.titlePt) === normalizar(filme.titleEn);

  // Leva o foco ao título para leitores de tela anunciarem o resultado.
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
  }, []);

  const ficha: [string, string][] = [];
  if (filme.director) ficha.push(['Direção', filme.director]);
  if (filme.year) ficha.push(['Ano', String(filme.year)]);
  if (filme.genres.length) ficha.push(['Gêneros', lista(filme.genres.map((g) => g.toLowerCase()))]);

  return (
    <motion.section
      aria-label="Resultado"
      className="relative z-10 -mt-10 sm:-mt-36"
      initial={reduz ? { opacity: 0 } : { opacity: 0, y: 64 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduz ? 0.12 : 0.5, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {/* Funde a base do palco com a sala para o texto assentar. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 -mx-4 h-40 bg-linear-to-b from-transparent via-sala/85 to-sala sm:mx-0 sm:h-64"
      />
      {/*
        No celular o título ocupa a largura toda e o pôster desce para o lado
        da ficha; em telas largas o pôster acompanha a coluna inteira.
      */}
      <div className="grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-4 sm:grid-cols-[11rem_1fr] sm:gap-x-8 sm:gap-y-5">
        <h2
          ref={titulo}
          tabIndex={-1}
          className="titulo sobre-palco col-span-2 text-xl sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-3xl"
        >
          <span className="block text-feixe">{filme.titlePt}</span>
          {!mesmoTitulo && (
            <span lang="en" className="mt-1 block text-lg text-legenda sm:text-2xl">
              {filme.titleEn}
            </span>
          )}
        </h2>

        <div className="sm:col-start-1 sm:row-span-3 sm:row-start-1">
          {filme.poster ? (
            <img
              src={filme.poster}
              alt={`Pôster de ${filme.titlePt}`}
              className="block aspect-[2/3] w-full object-cover"
            />
          ) : (
            <div
              role="img"
              aria-label="Pôster indisponível"
              className="relative aspect-[2/3] w-full"
              style={{
                background: `linear-gradient(160deg, hsl(${hash(String(filme.id)) % 360} 40% 28%), var(--pelicula))`,
              }}
            >
              <div className="granulacao" style={{ opacity: 0.18 }} />
            </div>
          )}
        </div>

        <div className="sm:col-start-2">
          {situacao && <div className="mb-3 text-lg font-semibold">{situacao}</div>}
          {ficha.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 sm:gap-x-6">
              {ficha.map(([termo, valor]) => (
                <div key={termo} className="contents">
                  <dt className="text-sussurro">{termo}</dt>
                  <dd>{valor}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="col-span-2 sm:col-span-1 sm:col-start-2">
          {filme.overview && <p className="sinopse">{filme.overview}</p>}
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </motion.section>
  );
}
