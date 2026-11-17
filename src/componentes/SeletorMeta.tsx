import { useId, useState } from 'react';

const FIXAS = [3, 5, 7, 10];

interface Props {
  valor: number;
  aoMudar(meta: number): void;
  desativado?: boolean;
}

/** Meta de pontos: 3, 5, 7, 10 ou um valor livre de 1 a 20. */
export function SeletorMeta({ valor, aoMudar, desativado }: Props) {
  const id = useId();
  const [livre, setLivre] = useState(FIXAS.includes(valor) ? '' : String(valor));

  function digitar(texto: string) {
    const limpo = texto.replace(/\D/g, '').slice(0, 2);
    setLivre(limpo);
    const n = Number(limpo);
    if (limpo && n >= 1 && n <= 20) aoMudar(n);
  }

  const foraDaFaixa = livre !== '' && (Number(livre) < 1 || Number(livre) > 20);

  return (
    <div role="group" aria-label="Meta de pontos" className="flex flex-wrap items-center gap-2">
      {FIXAS.map((n) => (
        <button
          key={n}
          type="button"
          className="opcao cifra text-lg"
          aria-pressed={valor === n && livre === ''}
          disabled={desativado}
          onClick={() => {
            setLivre('');
            aoMudar(n);
          }}
        >
          {n}
        </button>
      ))}
      <span className="flex items-center gap-2">
        <label htmlFor={id} className="ml-1 text-sussurro">
          ou
        </label>
        <input
          id={id}
          className="campo cifra w-24 text-lg"
          inputMode="numeric"
          placeholder="1 a 20"
          aria-label="Meta livre, de 1 a 20"
          aria-invalid={foraDaFaixa}
          aria-describedby={foraDaFaixa ? `${id}-erro` : undefined}
          value={livre}
          disabled={desativado}
          onChange={(e) => digitar(e.target.value)}
        />
      </span>
      {foraDaFaixa && (
        <p id={`${id}-erro`} role="alert" className="w-full text-xs text-erro">
          Use um número de 1 a 20.
        </p>
      )}
    </div>
  );
}
