import { CenaIndisponivel, type SceneHandle, type SceneProvider } from './SceneProvider';

/* A IFrame API não tem tipos oficiais; declaramos só o que usamos. */
interface YTPlayer {
  getDuration(): number;
  getCurrentTime(): number;
  getPlayerState(): number;
  seekTo(segundos: number, permitirBusca: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  destroy(): void;
}
interface YTApi {
  Player: new (alvo: HTMLElement, opcoes: Record<string, unknown>) => YTPlayer;
}
type JanelaYT = Window & { YT?: YTApi; onYouTubeIframeAPIReady?: () => void };

const TOCANDO = 1;
const ENCERRADO = 0;
/** Trailers curtos demais não dão três momentos distantes entre si. */
const DURACAO_MINIMA = 30;

let api: Promise<YTApi> | null = null;

function carregarApi(): Promise<YTApi> {
  api ??= new Promise<YTApi>((resolve, reject) => {
    const w = window as JanelaYT;
    if (w.YT?.Player) return resolve(w.YT);
    const falhar = (motivo: string) => {
      api = null;
      reject(new CenaIndisponivel(motivo));
    };
    const anterior = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      anterior?.();
      if (w.YT) resolve(w.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => falhar('a API do YouTube não carregou');
    document.head.appendChild(s);
    setTimeout(() => falhar('a API do YouTube demorou demais'), 12000);
  });
  return api;
}

function montarVideo(YT: YTApi, container: HTMLElement, key: string): Promise<SceneHandle> {
  return new Promise((resolve, reject) => {
    /*
     * O iframe tem o triplo da altura do palco e fica centralizado: o vídeo
     * 16:9 ocupa exatamente a área visível, e o título, o logotipo e as
     * sugestões do YouTube ficam para fora do recorte. Sem isso o próprio
     * player entregaria o nome do filme.
     */
    const caixa = document.createElement('div');
    caixa.style.cssText =
      'position:absolute;left:0;top:-100%;width:100%;height:300%;pointer-events:none';
    const alvo = document.createElement('div');
    caixa.appendChild(alvo);
    container.appendChild(caixa);

    let pronto = false;
    let destruido = false;
    let cancelarClipe: (() => void) | null = null;
    let aoErroTardio: (() => void) | null = null;
    let sondagem: ReturnType<typeof setInterval> | undefined;

    const desmontar = () => {
      if (destruido) return;
      destruido = true;
      clearInterval(sondagem);
      clearTimeout(limite);
      cancelarClipe?.();
      try {
        player.destroy();
      } catch {
        // o player pode já ter sumido junto com o iframe
      }
      caixa.remove();
    };

    const falhar = (motivo: string) => {
      if (pronto) return;
      desmontar();
      reject(new CenaIndisponivel(motivo));
    };

    const limite = setTimeout(() => falhar('o vídeo demorou demais'), 12000);

    const player: YTPlayer = new YT.Player(alvo, {
      width: '100%',
      height: '100%',
      videoId: key,
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        cc_load_policy: 0,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          let voltas = 0;
          sondagem = setInterval(() => {
            const duracao = player.getDuration?.() ?? 0;
            if (duracao > 0) {
              clearInterval(sondagem);
              if (duracao < DURACAO_MINIMA) return falhar('vídeo curto demais');
              clearTimeout(limite);
              pronto = true;
              resolve(handle(Math.floor(duracao)));
            } else if (++voltas > 50) {
              falhar('sem duração');
            }
          }, 120);
        },
        // Vídeo removido, privado ou com incorporação bloqueada.
        onError: () => (pronto ? aoErroTardio?.() : falhar('o YouTube recusou o vídeo')),
      },
    });

    const handle = (duracao: number): SceneHandle => ({
      duration: duracao,
      resolved: { provider: 'youtube', keys: [key] },

      playClip(inicio, tamanho, aoIniciar) {
        cancelarClipe?.();
        return new Promise<void>((ok, erro) => {
          let comecou = false;
          let acabou = false;
          const encerrar = (falha?: Error) => {
            if (acabou) return;
            acabou = true;
            clearInterval(relogio);
            clearTimeout(planoMudo);
            clearTimeout(desistencia);
            clearTimeout(teto);
            cancelarClipe = null;
            aoErroTardio = null;
            try {
              player.pauseVideo();
            } catch {
              // player destruído
            }
            if (falha) erro(falha);
            else ok();
          };
          let teto: ReturnType<typeof setTimeout> | undefined;
          cancelarClipe = () => encerrar();
          aoErroTardio = () => encerrar(new CenaIndisponivel('o vídeo parou de responder'));

          player.seekTo(inicio, true);
          player.playVideo();

          const relogio = setInterval(() => {
            const estado = player.getPlayerState();
            const agora = player.getCurrentTime();
            if (!comecou && estado === TOCANDO && agora >= inicio - 1) {
              comecou = true;
              aoIniciar?.();
              // Se o vídeo travar no meio, não deixa a rodada presa.
              teto = setTimeout(() => encerrar(), (tamanho + 6) * 1000);
            }
            if (comecou && (agora >= inicio + tamanho || estado === ENCERRADO)) encerrar();
          }, 80);

          // Navegador bloqueou o som automático: tenta de novo sem áudio.
          const planoMudo = setTimeout(() => {
            if (comecou) return;
            player.mute();
            player.playVideo();
          }, 2500);
          const desistencia = setTimeout(() => {
            if (!comecou) encerrar(new CenaIndisponivel('o vídeo não tocou'));
          }, 9000);
        });
      },

      stop() {
        cancelarClipe?.();
      },

      destroy: desmontar,
    });
  });
}

export const provedorYouTube: SceneProvider = {
  id: 'youtube',
  async mount(container, ref) {
    if (ref.provider !== 'youtube') throw new CenaIndisponivel('referência de outro provedor');
    const YT = await carregarApi();
    let ultimo: unknown = new CenaIndisponivel('sem trailer');
    // Tenta os trailers em ordem até um carregar.
    for (const key of ref.keys) {
      try {
        return await montarVideo(YT, container, key);
      } catch (e) {
        ultimo = e;
      }
    }
    throw ultimo;
  },
};
