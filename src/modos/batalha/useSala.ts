import { useEffect, useMemo, useRef, useState } from 'react';
import type { SceneRef } from '../../cena';
import type { Perfil } from '../../lib/armazenamento';
import type { Movie, MovieLite } from '../../lib/tipos';
import { Anfitriao } from './anfitriao';
import { conectar, type Transporte } from './transporte';
import type { Ajustes, EstadoSala, Msg } from './tipos';

export interface Sala {
  estado: EstadoSala | null;
  /** O filme desta rodada, só para quem é o projecionista. */
  meuFilme: { rodada: number; filme: Movie } | null;
  erro: string;
  aviso: string;
  conexao: 'conectando' | 'ok' | 'falhou';
  /** O anfitrião está montando a lista de filmes. */
  preparando: boolean;
  /** O anfitrião caiu; a sala espera ele voltar. */
  hostFora: boolean;
  acao: {
    liberar(t: number, ref: SceneRef): void;
    palpitar(filme: MovieLite): void;
    indisponivel(): void;
    // só o anfitrião
    ajustar(parcial: Partial<Ajustes>): void;
    comecar(): void;
    avancar(): void;
    jogarDeNovo(): void;
    encerrar(): void;
  };
}

/**
 * Liga a tela à sala. O anfitrião roda a classe Anfitriao aqui mesmo; os
 * demais só enviam pedidos e recebem o estado publicado.
 */
export function useSala(codigo: string, perfil: Perfil, souHost: boolean): Sala {
  const [estado, setEstado] = useState<EstadoSala | null>(null);
  const [meuFilme, setMeuFilme] = useState<Sala['meuFilme']>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [conexao, setConexao] = useState<Sala['conexao']>('conectando');
  const [preparando, setPreparando] = useState(false);
  const [hostFora, setHostFora] = useState(false);
  const transporte = useRef<Transporte | null>(null);
  const anfitriao = useRef<Anfitriao | null>(null);
  const hostId = useRef('');

  useEffect(() => {
    setPreparando(false);
    let vivo = true;
    let recebeu = false;
    let nova: ReturnType<typeof setTimeout> | undefined;
    let host: Anfitriao | null = null;

    const t = conectar(codigo, perfil.id, {
      aoReceber(msg) {
        if (!vivo) return;
        if (host) return host.receber(msg);
        switch (msg.tipo) {
          case 'estado':
            recebeu = true;
            hostId.current = msg.estado.host;
            setEstado(msg.estado);
            setHostFora(false);
            break;
          case 'filme':
            if (msg.para === perfil.id) setMeuFilme({ rodada: msg.rodada, filme: msg.filme });
            break;
          case 'recusa':
            if (msg.para === perfil.id) setErro(msg.motivo);
            break;
          case 'fim':
            setErro('O anfitrião encerrou a sala.');
            break;
        }
      },
      aoSair(id) {
        if (!vivo) return;
        if (host) host.sair(id);
        else if (id === hostId.current) setHostFora(true);
      },
      aoStatus(status) {
        if (!vivo) return;
        setConexao(status);
        if (status !== 'ok') return;
        if (host) return host.iniciar();
        // Pede entrada até o anfitrião responder com o estado.
        let pedidos = 0;
        const pedir = () => {
          if (!vivo || recebeu) return;
          if (pedidos++ >= 4) return setErro('Sala não encontrada. Confira o código.');
          t.enviar({ tipo: 'entrar', jogador: perfil });
          nova = setTimeout(pedir, 1500);
        };
        pedir();
      },
    });
    transporte.current = t;

    if (souHost) {
      host = new Anfitriao(codigo, perfil, {
        enviar: (msg) => t.enviar(msg),
        aoEstado: (e) => vivo && setEstado(e),
        aoFilme: (rodada, filme) => vivo && setMeuFilme({ rodada, filme }),
        aoPreparar: (ativo) => vivo && setPreparando(ativo),
        aoAviso: (texto) => vivo && setAviso(texto),
      });
      anfitriao.current = host;
      hostId.current = perfil.id;
      setEstado(host.estado);
    }

    return () => {
      vivo = false;
      clearTimeout(nova);
      if (host) host.destruir();
      else t.enviar({ tipo: 'sair', id: perfil.id });
      t.fechar();
      transporte.current = null;
      anfitriao.current = null;
    };
    // O nome só importa na entrada; mudar depois não reconecta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo, perfil.id, souHost]);

  const acao = useMemo<Sala['acao']>(() => {
    // O anfitrião trata os próprios pedidos direto, sem passar pela rede.
    const pedir = (msg: Msg) => {
      if (anfitriao.current) anfitriao.current.receber(msg);
      else transporte.current?.enviar(msg);
    };
    return {
      liberar: (t, ref) => pedir({ tipo: 'liberar', de: perfil.id, t, ref }),
      palpitar: (filme) => pedir({ tipo: 'palpite', de: perfil.id, filme }),
      indisponivel: () => pedir({ tipo: 'indisponivel', de: perfil.id }),
      ajustar: (parcial) => anfitriao.current?.ajustar(parcial),
      comecar: () => {
        setAviso('');
        void anfitriao.current?.comecar();
      },
      avancar: () => void anfitriao.current?.avancar(),
      jogarDeNovo: () => anfitriao.current?.jogarDeNovo(),
      encerrar: () => anfitriao.current?.encerrar(),
    };
  }, [perfil.id]);

  return { estado, meuFilme, erro, aviso, conexao, preparando, hostFora, acao };
}
