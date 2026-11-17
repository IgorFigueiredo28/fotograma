import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { CLIPE, type SceneHandle, type SceneRef } from './SceneProvider';
import { provedorDe } from './provedores';

export type StatusCena =
  | 'vazia' // nada montado
  | 'carregando' // montando o vídeo
  | 'pronta' // dá para escolher o tempo
  | 'buscando' // carregando o momento escolhido
  | 'tocando' // vídeo em andamento (cenas em quadros passam direto)
  | 'congelada' // o quadro está na tela
  | 'falhou';

export interface Cena {
  /** Onde o provedor monta a imagem. O Palco liga este ref. */
  alvo: RefObject<HTMLDivElement | null>;
  status: StatusCena;
  /** Segundos. 0 enquanto não se sabe. */
  duracao: number;
  /** Referência que realmente carregou, para repassar a outros jogadores. */
  resolvida: SceneRef | null;
  /** A cena é um quadro parado (fica na tela, sem "rever"). */
  estatica: boolean;
  /** Intervalo que mostra o mesmo quadro que `t`, quando a cena é em quadros. */
  trecho(t: number): { de: number; ate: number } | null;
  tocar(t: number): void;
}

/** Liga um SceneProvider ao ciclo de vida do React. */
export function useCena(ref: SceneRef | null, aoFalhar?: () => void): Cena {
  const alvo = useRef<HTMLDivElement | null>(null);
  const handle = useRef<SceneHandle | null>(null);
  const ficha = useRef(0);
  const falha = useRef(aoFalhar);
  falha.current = aoFalhar;

  const [status, setStatus] = useState<StatusCena>('vazia');
  const [duracao, setDuracao] = useState(0);
  const [resolvida, setResolvida] = useState<SceneRef | null>(null);
  const [estatica, setEstatica] = useState(false);

  const chave = ref ? JSON.stringify(ref) : '';

  useEffect(() => {
    const onde = alvo.current;
    setDuracao(0);
    setResolvida(null);
    if (!ref || !onde) {
      setStatus('vazia');
      return;
    }
    let vivo = true;
    setStatus('carregando');
    const camada = document.createElement('div');
    camada.style.cssText = 'position:absolute;inset:0';
    onde.appendChild(camada);

    provedorDe(ref)
      .mount(camada, ref)
      .then((h) => {
        if (!vivo) return h.destroy();
        handle.current = h;
        setDuracao(h.duration);
        setResolvida(h.resolved);
        setEstatica(Boolean(h.still));
        setStatus('pronta');
      })
      .catch(() => {
        if (!vivo) return;
        setStatus('falhou');
        falha.current?.();
      });

    return () => {
      vivo = false;
      ficha.current++;
      handle.current?.destroy();
      handle.current = null;
      camada.remove();
    };
    // A referência é comparada pelo conteúdo, não pela identidade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const tocar = useCallback((t: number) => {
    const h = handle.current;
    if (!h) return;
    const minha = ++ficha.current;
    const atual = () => minha === ficha.current && handle.current === h;
    setStatus('buscando');
    h.playClip(t, CLIPE, () => atual() && setStatus('tocando')).then(
      () => atual() && setStatus('congelada'),
      () => {
        if (!atual()) return;
        setStatus('falhou');
        falha.current?.();
      },
    );
  }, []);

  const trecho = useCallback((t: number) => handle.current?.segment?.(t) ?? null, []);

  return { alvo, status, duracao, resolvida, estatica, trecho, tocar };
}
