import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import type { Cena } from '../cena';

interface Props {
  cena: Cena;
  /** No resultado, o quadro congelado ganha cor. */
  cor?: boolean;
  /** Incrementa a cada palpite errado: o quadro escurece e treme. */
  tremor?: number;
  /** Incrementa a cada acerto: um flash de projetor. */
  flash?: number;
  /** Texto do quadro vazio (carregando, instrução). */
  aviso?: string;
  /** Imagem de fundo para quando não há quadro congelado (resultado após recarregar). */
  fundo?: string | null;
  aoRever?: () => void;
  /** Legenda sobre o palco. */
  children?: ReactNode;
}

/** A tela: 16:9 com barras, onde o quadro escolhido aparece. */
export function Palco({ cena, cor = false, tremor = 0, flash = 0, aviso, fundo, aoRever, children }: Props) {
  const reduz = useReducedMotion();
  const corpo = useAnimationControls();
  const sombra = useAnimationControls();
  const clarao = useAnimationControls();

  useEffect(() => {
    if (!tremor) return;
    if (!reduz) {
      void corpo.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.12, ease: 'linear' } });
    }
    void sombra.start({
      opacity: [0, 0.6, 0],
      transition: { duration: reduz ? 0.12 : 0.36, times: [0, 0.3, 1] },
    });
  }, [tremor, reduz, corpo, sombra]);

  useEffect(() => {
    if (!flash) return;
    void clarao.start({ opacity: [0, 0.5, 0], transition: { duration: reduz ? 0.12 : 0.45 } });
  }, [flash, reduz, clarao]);

  const visivel = cena.status === 'tocando' || cena.status === 'congelada';
  const colorido = cena.status === 'tocando' || (cor && visivel);
  const filtro = !visivel
    ? 'blur(14px) grayscale(1) brightness(1)'
    : colorido
      ? 'blur(0px) grayscale(0) brightness(1)'
      : 'blur(0px) grayscale(1) brightness(0.5)';
  const mostrarFundo = Boolean(fundo) && cor && !visivel;

  return (
    <motion.div animate={corpo} className="palco max-sm:-mx-4 max-sm:w-auto max-sm:max-w-none">
      {/* Camada onde o provedor monta o vídeo. A revelação é este filtro. */}
      <motion.div
        ref={cena.alvo}
        className="absolute inset-0"
        initial={false}
        animate={reduz ? { opacity: visivel ? 1 : 0 } : { opacity: visivel ? 1 : 0, filter: filtro }}
        style={reduz ? { filter: filtro } : undefined}
        transition={{ duration: reduz ? 0.12 : 0.5, ease: 'easeOut' }}
      />

      {mostrarFundo && (
        <motion.img
          src={fundo ?? undefined}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduz ? 0.12 : 0.5 }}
        />
      )}

      {!visivel && !mostrarFundo && (
        <div className="quadro-vazio">
          {aviso && (
            <p role="status" className="text-sussurro">
              {aviso}
            </p>
          )}
        </div>
      )}

      <div className="granulacao" />
      <div className="palco-vinheta" />
      <div className="palco-barra top-0" />
      <div className="palco-barra bottom-0" />

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black"
        initial={{ opacity: 0 }}
        animate={sombra}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-feixe"
        initial={{ opacity: 0 }}
        animate={clarao}
      />

      {children && (
        <div className="absolute inset-x-0 bottom-[9%] px-5 text-center text-base sm:text-lg">
          {children}
        </div>
      )}

      {aoRever && (
        <button
          type="button"
          onClick={aoRever}
          className="botao absolute right-3 top-[9%] min-h-12 border-feixe/30 bg-pelicula/70 backdrop-blur-sm sm:right-4"
        >
          Rever
        </button>
      )}
    </motion.div>
  );
}
