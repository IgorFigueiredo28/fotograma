import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from 'framer-motion';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { falado, timecode } from '../lib/tempo';

export interface Zona {
  de: number;
  ate: number;
}

interface Props {
  /** Duração em segundos. 0 enquanto carrega. */
  duracao: number;
  /** Segundo escolhido. Define a posição inicial e o valor anunciado. */
  valor: number;
  aoMudar(valor: number): void;
  travada?: boolean;
  /** Trechos já usados, mostrados hachurados. */
  zonas?: Zona[];
  /**
   * Segundos do fim que não podem ser escolhidos. Só vídeo precisa disso
   * (o trecho tem que caber); quadro parado usa o filme até o último segundo.
   */
  reserva?: number;
}

/** Largura máxima da parte útil da fita: um longa de 2 h cabe em poucos arrastos. */
const FITA_MAX = 3600;
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Pixels por segundo. Vídeos curtos usam 12; filmes inteiros encolhem para caber. */
function escala(duracao: number): number {
  if (duracao <= 300) return 12;
  return Math.min(6, FITA_MAX / duracao);
}

/** De quantos em quantos minutos numerar a borda, para os rótulos não se tocarem. */
function passoDoCodigo(pps: number): number {
  const minimo = 96 / (60 * pps);
  return [1, 2, 5, 10, 15, 30, 60].find((p) => p >= minimo) ?? 60;
}

/**
 * O seletor de tempo: uma tira de 35 mm que corre sob uma janela fixa.
 * Arrastar tem inércia e encaixa em segundos inteiros. Os quadros não
 * mostram o filme; só o que está sob a janela vai para o palco.
 */
export function Pelicula({ duracao, valor, aoMudar, travada = false, zonas = [], reserva = 0 }: Props) {
  const trilho = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const reduz = useReducedMotion();

  const pps = escala(duracao);
  const max = Math.max(0, Math.floor(duracao - Math.max(reserva, 1)));
  const inativa = travada || duracao <= 0;
  const x = useMotionValue(-valor * pps);
  const atual = useRef(valor);
  const destino = useRef(valor);
  const emMovimento = useRef(false);
  const animacao = useRef(0);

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

  // Ao travar (momento confirmado), a inércia para e a fita assenta no valor confirmado.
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
    // Teclas em sequência: só a animação mais recente libera a fita, senão um
    // fim atrasado deixaria o destino recuar para um ponto intermediário.
    const minha = ++animacao.current;
    animate(x, -alvo * pps, {
      duration: reduz ? 0 : 0.14,
      ease: 'easeOut',
      onComplete: () => {
        if (minha === animacao.current) emMovimento.current = false;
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

  // O momento escolhido é o centro da janela, marcado pelo fio vertical.
  const zero = largura / 2;
  const passoMin = passoDoCodigo(pps);
  const longa = duracao >= 3600;
  const marcas =
    duracao > 0
      ? Array.from({ length: Math.floor(duracao / 60 / passoMin) + 1 }, (_, i) => i * passoMin)
      : [];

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
            animacao.current++;
            emMovimento.current = false;
          }}
          onDragEnd={() => {
            if (reduz) x.set(-atual.current * pps);
          }}
        >
          <div className="pelicula-furos" />
          <div className="pelicula-quadros">
            <div className="pelicula-quadros-imagem" style={{ left: zero, width: duracao * pps }}>
              {zonas.map((z) => {
                const de = Math.max(0, z.de);
                const ate = Math.min(duracao, z.ate);
                return (
                  <div
                    key={`${z.de}-${z.ate}`}
                    className="pelicula-zona"
                    style={{ left: de * pps, width: Math.max(0, ate - de) * pps }}
                  />
                );
              })}
            </div>
          </div>
          <div className="pelicula-codigo cifra" aria-hidden="true">
            {marcas.map((m) => (
              <span key={m} style={{ left: zero + m * 60 * pps }}>
                {/* Filmes inteiros numeram em horas e minutos; vídeos curtos, em minutos e segundos. */}
                {longa ? timecode(m * 60).slice(0, 5) : timecode(m * 60).slice(3)}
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
        <b />
      </div>
    </div>
  );
}
