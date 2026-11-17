import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from 'framer-motion';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CLIPE } from '../cena';
import { falado } from '../lib/tempo';

interface Props {
  /** Duração do vídeo em segundos. 0 enquanto carrega. */
  duracao: number;
  /** Segundo em que o trecho começa. Define a posição inicial e o valor anunciado. */
  valor: number;
  aoMudar(valor: number): void;
  travada?: boolean;
  /** Momentos já usados; viram zonas hachuradas de `distancia` segundos para cada lado. */
  marcas?: number[];
  distancia?: number;
}

const JANELA = 48;
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * O seletor de tempo: uma tira de 35 mm que corre sob uma janela fixa.
 * Arrastar tem inércia e encaixa em segundos inteiros. Os quadros não
 * mostram o filme; só o que está sob a janela vai para o palco.
 */
export function Pelicula({ duracao, valor, aoMudar, travada = false, marcas = [], distancia = 0 }: Props) {
  const trilho = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const reduz = useReducedMotion();

  // Pixels por segundo. Trailers usam 12, e a janela de 48 px equivale ao trecho de 4 s.
  const pps = duracao <= 300 ? 12 : duracao <= 1500 ? 6 : 3;
  const max = Math.max(0, Math.floor(duracao - CLIPE));
  const inativa = travada || duracao <= 0;
  const x = useMotionValue(-valor * pps);
  const atual = useRef(valor);
  const destino = useRef(valor);
  const emMovimento = useRef(false);

  useLayoutEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const medir = () => setLargura(el.clientWidth);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // A fita se move; o valor é derivado da posição.
  useMotionValueEvent(x, 'change', (px) => {
    const t = limitar(Math.round(-px / pps), 0, max);
    if (t === atual.current) return;
    atual.current = t;
    if (!emMovimento.current) destino.current = t;
    aoMudar(t);
  });

  /*
   * A posição da fita é a fonte da verdade; `valor` só a inicializa. Seguir
   * `valor` a cada render criaria uma corrida: o React confirma um segundo
   * intermediário quando a fita já passou dele, e ela voltaria para trás.
   * Para outro filme, remonte o componente (key). Aqui só se reposiciona
   * quando a escala muda, ao descobrir a duração.
   */
  useEffect(() => {
    x.stop();
    x.set(-atual.current * pps);
  }, [pps, x]);

  // Ao travar (cena revelada), a inércia para e a fita assenta no valor confirmado.
  useEffect(() => {
    if (!travada) return;
    x.stop();
    emMovimento.current = false;
    atual.current = valor;
    destino.current = valor;
    x.set(-valor * pps);
  }, [travada, valor, pps, x]);

  function irPara(t: number) {
    const alvo = limitar(t, 0, max);
    destino.current = alvo;
    emMovimento.current = true;
    animate(x, -alvo * pps, {
      duration: reduz ? 0 : 0.14,
      ease: 'easeOut',
      onComplete: () => {
        emMovimento.current = false;
      },
    });
  }

  function aoTeclar(e: KeyboardEvent) {
    if (inativa) return;
    const passo = e.shiftKey ? 10 : 1;
    const saltos: Record<string, number> = {
      ArrowRight: passo,
      ArrowUp: passo,
      ArrowLeft: -passo,
      ArrowDown: -passo,
      PageUp: 60,
      PageDown: -60,
      Home: -Infinity,
      End: Infinity,
    };
    const salto = saltos[e.key];
    if (salto === undefined) return;
    e.preventDefault();
    irPara(destino.current + salto);
  }

  // Posição do segundo zero dentro da fita: a borda esquerda da janela.
  const zero = Math.max(0, largura / 2 - JANELA / 2);
  const minutos = duracao > 0 ? Array.from({ length: Math.floor(duracao / 60) + 1 }, (_, m) => m) : [];

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Momento do filme"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={valor}
      aria-valuetext={falado(valor)}
      aria-disabled={inativa}
      onKeyDown={aoTeclar}
      className={`pelicula -mx-4 sm:mx-0 ${inativa ? 'opacity-60' : ''}`}
    >
      <div ref={trilho} className="pelicula-trilho">
        <motion.div
          className="pelicula-fita"
          style={{ x, width: largura + duracao * pps }}
          drag={inativa ? false : 'x'}
          dragConstraints={{ left: -max * pps, right: 0 }}
          dragElastic={0.04}
          dragMomentum={!reduz}
          dragTransition={{
            power: 0.28,
            timeConstant: 240,
            // A inércia sempre termina num segundo inteiro.
            modifyTarget: (alvo) => limitar(Math.round(alvo / pps), -max, 0) * pps,
          }}
          onDragStart={() => {
            emMovimento.current = false;
          }}
          onDragEnd={() => {
            if (reduz) x.set(-atual.current * pps);
          }}
        >
          <div className="pelicula-furos" />
          <div className="pelicula-quadros">
            <div className="pelicula-quadros-imagem" style={{ left: zero, width: duracao * pps }}>
              {marcas.map((m) => {
                const de = Math.max(0, m - distancia);
                const ate = Math.min(duracao, m + distancia);
                return (
                  <div
                    key={m}
                    className="pelicula-zona"
                    style={{ left: de * pps, width: (ate - de) * pps }}
                  />
                );
              })}
            </div>
          </div>
          <div className="pelicula-codigo cifra" aria-hidden="true">
            {minutos.map((m) => (
              <span key={m} style={{ left: zero + m * 60 * pps }}>
                {String(m).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          <div className="pelicula-furos" />
          <div className="granulacao" />
        </motion.div>
      </div>
      {/* A janela fixa, com as quatro cantoneiras. */}
      <div className="pelicula-janela" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
