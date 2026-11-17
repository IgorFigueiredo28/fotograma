import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

const CHAVE = 'fotograma:leader';
/** 3, 2, 1 em 1,2 s. */
const PASSO = 400;

function jaViu(): boolean {
  try {
    return sessionStorage.getItem(CHAVE) === '1';
  } catch {
    return true;
  }
}

/**
 * O único momento orquestrado do jogo: a contagem de leader de película,
 * uma vez por sessão, com opção de pular.
 */
export function Leader() {
  const reduz = useReducedMotion();
  const [numero, setNumero] = useState(() => (jaViu() ? 0 : 3));

  useEffect(() => {
    if (numero <= 0) return;
    try {
      sessionStorage.setItem(CHAVE, '1');
    } catch {
      // sem sessionStorage a contagem só aparece de novo ao recarregar
    }
    const t = setTimeout(() => setNumero((n) => n - 1), PASSO);
    return () => clearTimeout(t);
  }, [numero]);

  return (
    <AnimatePresence>
      {numero > 0 && (
        <motion.div
          key="leader"
          role="dialog"
          aria-label="Abertura"
          className="fixed inset-0 z-50 grid place-items-center bg-sala"
          exit={{ opacity: 0 }}
          transition={{ duration: reduz ? 0.12 : 0.25 }}
        >
          <div className="relative grid h-56 w-56 place-items-center sm:h-72 sm:w-72">
            <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
              <circle cx="50" cy="50" r="46" fill="none" stroke="var(--penumbra)" strokeWidth="1" />
              <path d="M50 0v100M0 50h100" stroke="var(--penumbra)" strokeWidth="1" />
              {!reduz && (
                <motion.circle
                  key={numero}
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="var(--feixe)"
                  strokeWidth="1.5"
                  pathLength={1}
                  strokeDasharray="1 1"
                  transform="rotate(-90 50 50)"
                  initial={{ strokeDashoffset: 1 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: PASSO / 1000, ease: 'linear' }}
                />
              )}
            </svg>
            <motion.span
              key={numero}
              aria-live="polite"
              className="titulo relative text-[6rem] text-feixe sm:text-[8rem]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
            >
              {numero}
            </motion.span>
          </div>
          <button
            type="button"
            className="botao absolute bottom-[max(2rem,env(safe-area-inset-bottom))]"
            onClick={() => setNumero(0)}
            autoFocus
          >
            Pular
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
