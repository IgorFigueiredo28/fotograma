import { pistasDe } from '../lib/mocks';
import { hash, semente } from '../lib/sorteio';
import { CenaIndisponivel, type SceneProvider } from './SceneProvider';

/** Duração fictícia, parecida com a de um longa (1 h 50 min). */
const DURACAO = 6600;

/**
 * Cena de demonstração para rodar sem TMDB. Em vez de um quadro do filme,
 * desenha luzes abstratas e mostra uma pista em texto; o momento escolhido
 * na película decide a pista, como decide o quadro no jogo de verdade.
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
    const passo = DURACAO / pistas.length;
    const trecho = (t: number) => Math.min(pistas.length - 1, Math.max(0, Math.floor(t / passo)));

    function desenhar(t: number) {
      const w = Math.max(1, Math.round(tela.clientWidth));
      const h = Math.max(1, Math.round(tela.clientHeight));
      tela.width = w;
      tela.height = h;
      const s = trecho(t);
      const rng = semente(hash(`${ref.provider}:${matiz}:${s}`));
      const h1 = (matiz + s * 29) % 360;
      const h2 = (h1 + 30 + rng() * 70) % 360;

      const fundo = ctx!.createLinearGradient(0, 0, w, h);
      fundo.addColorStop(0, `hsl(${h1} 45% 12%)`);
      fundo.addColorStop(1, `hsl(${h2} 50% 24%)`);
      ctx!.fillStyle = fundo;
      ctx!.fillRect(0, 0, w, h);

      // Luzes desfocadas, em posições fixas para cada pista.
      for (let i = 0; i < 9; i++) {
        const x = rng() * w;
        const y = rng() * h;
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
      still: true,

      segment(t) {
        const i = trecho(t);
        return { de: i * passo, ate: (i + 1) * passo };
      },

      async playClip(inicio, _tamanho, aoIniciar) {
        desenhar(inicio);
        aoIniciar?.();
      },

      stop() {},

      destroy() {
        tela.remove();
        texto.remove();
      },
    };
  },
};
