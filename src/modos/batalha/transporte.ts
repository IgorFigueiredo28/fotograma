import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Msg } from './tipos';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Sem Supabase configurado, a sala usa BroadcastChannel (abas do mesmo navegador). */
export const temSupabase = Boolean(url && chave);

export interface Transporte {
  enviar(msg: Msg): void;
  fechar(): void;
}

interface Ouvintes {
  aoReceber(msg: Msg): void;
  /** Alguém fechou a aba ou perdeu a conexão. */
  aoSair(id: string): void;
  aoStatus(status: 'ok' | 'falhou'): void;
}

let cliente: SupabaseClient | null = null;

/** Canal Realtime com broadcast (mensagens) e presence (quem caiu). */
function viaSupabase(codigo: string, meuId: string, o: Ouvintes): Transporte {
  cliente ??= createClient(url!, chave!, { realtime: { params: { eventsPerSecond: 20 } } });
  const canal = cliente.channel(`fotograma:${codigo}`, {
    config: { broadcast: { self: false }, presence: { key: meuId } },
  });
  let pronto = false;
  const fila: Msg[] = [];

  const enviar = (msg: Msg) => {
    if (!pronto) return void fila.push(msg);
    void canal.send({ type: 'broadcast', event: 'msg', payload: msg });
  };

  canal
    .on('broadcast', { event: 'msg' }, ({ payload }) => o.aoReceber(payload as Msg))
    .on('presence', { event: 'leave' }, ({ key }) => o.aoSair(key))
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        pronto = true;
        void canal.track({ id: meuId });
        fila.splice(0).forEach(enviar);
        o.aoStatus('ok');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        o.aoStatus('falhou');
      }
    });

  return {
    enviar,
    fechar() {
      void cliente?.removeChannel(canal);
    },
  };
}

type MsgLocal = Msg | { tipo: '__tchau'; id: string };

/** Mesmo contrato, sem servidor: serve para testar a Batalha em duas abas. */
function viaLocal(codigo: string, meuId: string, o: Ouvintes): Transporte {
  const canal = new BroadcastChannel(`fotograma:${codigo}`);
  canal.onmessage = (e: MessageEvent<MsgLocal>) => {
    const msg = e.data;
    if (msg.tipo === '__tchau') o.aoSair(msg.id);
    else o.aoReceber(msg);
  };
  const tchau = () => canal.postMessage({ tipo: '__tchau', id: meuId } satisfies MsgLocal);
  window.addEventListener('pagehide', tchau);
  const partida = setTimeout(() => o.aoStatus('ok'), 0);
  return {
    enviar: (msg) => canal.postMessage(msg),
    fechar() {
      clearTimeout(partida);
      tchau();
      window.removeEventListener('pagehide', tchau);
      canal.close();
    },
  };
}

export function conectar(codigo: string, meuId: string, ouvintes: Ouvintes): Transporte {
  return temSupabase ? viaSupabase(codigo, meuId, ouvintes) : viaLocal(codigo, meuId, ouvintes);
}
