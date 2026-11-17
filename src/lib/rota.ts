import { useEffect, useState } from 'react';

export type Rota =
  | { modo: 'diario' }
  | { modo: 'treino' }
  | { modo: 'batalha'; codigo?: string };

function lerRota(): Rota {
  const [, modo, arg] = window.location.hash.split('/');
  if (modo === 'treino') return { modo: 'treino' };
  if (modo === 'batalha') {
    const codigo = (arg ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    return { modo: 'batalha', codigo: codigo.length === 5 ? codigo : undefined };
  }
  return { modo: 'diario' };
}

/** Roteamento por hash: funciona em qualquer hospedagem estática. */
export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const aoMudar = () => setRota(lerRota());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);
  return rota;
}

export function ir(caminho: string): void {
  window.location.hash = caminho;
}
