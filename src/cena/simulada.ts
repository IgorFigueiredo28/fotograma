import { pistasDe } from '../lib/mocks';
import { hash, semente } from '../lib/sorteio';
import { CenaIndisponivel, type SceneProvider } from './SceneProvider';

/** Duração fictícia, parecida com a de um trailer. */
const DURACAO = 150;

/**
 * Cena de demonstração para rodar sem TMDB nem YouTube. Desenha luzes
 * abstratas e mostra uma pista em texto; o momento escolhido na película
 * decide a pista, então escolher outro tempo continua valendo a pena.
 */
export const provedorSimulado: SceneProvider = {
  id: 'simulada',
  async mount(container, ref) {
    if (ref.provider !== 'simulada') throw new CenaIndisponivel('referência de outro provedor');
    const pistas = pistasDe(ref.id);
    if (!pistas?.length) throw new CenaIndisponivel('filme sem pistas');

    const tela = document.createElement('canvas');
    tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const texto = document.createElement('p');
    texto.className = 'cena-pista sobre-palco';
    container.append(tela, texto);
    const ctx = tela.getContext('2d');
    if (!ctx) throw new CenaIndisponivel('canvas indisponível');

    const matiz = hash(String(ref.id)) % 360;
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let quadro = 0;
    let fim: ReturnType<typeof setTimeout> | undefined;
    let soltar: (() => void) | null = null;

    const trecho = (t: number) =>
      Math.min(pistas.length - 1, Math.floor((t / DURACAO) * pistas.length));

    function desenhar(t: number) {
      const w = Math.max(1, Math.round(tela.clientWidth));
      const h = Math.max(1, Math.round(tela.clientHeight));
      if (tela.width !== w || tela.height !== h) {
        tela.width = w;
        tela.height = h;
      }
      const s = trecho(t);
      const rng = semente(hash(`${ref.provider}:${matiz}:${s}`));
      const h1 = (matiz + s * 29) % 360;
      const h2 = (h1 + 30 + rng() * 70) % 360;

      const fundo = ctx!.createLinearGradient(0, 0, w, h);
      fundo.addColorStop(0, `hsl(${h1} 45% 12%)`);
      fundo.addColorStop(1, `hsl(${h2} 50% 24%)`);
      ctx!.fillStyle = fundo;
      ctx!.fillRect(0, 0, w, h);

      // Luzes desfocadas que derivam devagar com o tempo.
      for (let i = 0; i < 9; i++) {
        const x = (rng() + 0.04 * Math.sin(t * 0.7 + i * 1.7)) * w;
        const y = (rng() + 0.03 * Math.cos(t * 0.5 + i)) * h;
        const r = (0.08 + rng() * 0.2) * w;
        const luz = ctx!.createRadialGradient(x, y, 0, x, y, r);
        luz.addColorStop(0, `hsla(${(h2 + rng() * 50) % 360} 75% 62% / 0.26)`);
        luz.addColorStop(1, 'hsla(0 0% 0% / 0)');
        ctx!.fillStyle = luz;
        ctx!.fillRect(0, 0, w, h);
      }
      texto.textContent = pistas![s];
    }

    return {
      duration: DURACAO,
      resolved: ref,

      playClip(inicio, tamanho, aoIniciar) {
        soltar?.();
        return new Promise<void>((ok) => {
          const encerrar = () => {
            cancelAnimationFrame(quadro);
            clearTimeout(fim);
            soltar = null;
            ok();
          };
          soltar = encerrar;
          desenhar(inicio);
          aoIniciar?.();
          // O timer garante o fim mesmo com a aba em segundo plano, quando
          // o navegador pausa requestAnimationFrame.
          fim = setTimeout(encerrar, tamanho * 1000);
          if (parado) return;
          const partida = performance.now();
          const passo = (agora: number) => {
            const decorrido = (agora - partida) / 1000;
            if (decorrido >= tamanho) return encerrar();
            desenhar(inicio + decorrido);
            quadro = requestAnimationFrame(passo);
          };
          quadro = requestAnimationFrame(passo);
        });
      },

      stop() {
        soltar?.();
      },

      destroy() {
        soltar?.();
        tela.remove();
        texto.remove();
      },
    };
  },
};
