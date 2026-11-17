import { CenaIndisponivel, type SceneProvider } from './SceneProvider';

const BASE = 'https://image.tmdb.org/t/p/w1280';

/**
 * Cena padrão: quadros estáticos do próprio filme (as fotos sem texto do
 * TMDB). A duração do filme é dividida em partes iguais, uma por quadro, e o
 * momento escolhido na película decide qual aparece.
 *
 * O TMDB não informa em que minuto cada foto acontece, então a posição de
 * cada quadro na linha do tempo é fixa por filme, mas não é o minuto real.
 */
export const provedorQuadros: SceneProvider = {
  id: 'quadros',
  async mount(container, ref) {
    if (ref.provider !== 'quadros') throw new CenaIndisponivel('referência de outro provedor');
    const total = ref.quadros.length;
    if (!total || ref.duracao <= 0) throw new CenaIndisponivel('filme sem quadros');

    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
    container.appendChild(img);

    const passo = ref.duracao / total;
    const indice = (t: number) => Math.min(total - 1, Math.max(0, Math.floor(t / passo)));
    let pedido = 0;

    return {
      duration: ref.duracao,
      resolved: ref,
      still: true,

      segment(t) {
        const i = indice(t);
        return { de: i * passo, ate: (i + 1) * passo };
      },

      playClip(inicio, _tamanho, aoIniciar) {
        const meu = ++pedido;
        return new Promise<void>((ok, erro) => {
          // Carrega fora da tela e só troca quando a imagem está pronta.
          const pre = new Image();
          const limite = setTimeout(
            () => erro(new CenaIndisponivel('a imagem demorou demais')),
            12000,
          );
          pre.onload = () => {
            clearTimeout(limite);
            if (meu !== pedido) return ok();
            img.src = pre.src;
            aoIniciar?.();
            ok();
          };
          pre.onerror = () => {
            clearTimeout(limite);
            erro(new CenaIndisponivel('a imagem não carregou'));
          };
          pre.src = BASE + ref.quadros[indice(inicio)];
        });
      },

      stop() {
        pedido++;
      },

      destroy() {
        pedido++;
        img.remove();
      },
    };
  },
};
