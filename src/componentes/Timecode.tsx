import { timecode } from '../lib/tempo';

const DIGITOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Casa({ digito }: { digito: number }) {
  return (
    <span className="odometro-casa">
      <span className="odometro-rolo" style={{ transform: `translateY(-${digito * 10}%)` }}>
        {DIGITOS.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}

/**
 * Timecode hh:mm:ss com dígitos que rolam como odômetro.
 * É decorativo para leitores de tela: o valor falado está no slider.
 */
export function Timecode({ segundos, apagado }: { segundos: number; apagado?: boolean }) {
  const texto = timecode(segundos);
  return (
    <div
      aria-hidden="true"
      className={`cifra odometro display transition-colors ${apagado ? 'text-sussurro' : 'text-feixe'}`}
    >
      {texto.split('').map((c, i) =>
        c === ':' ? (
          <span key={i} className="px-[0.04em] text-sussurro">
            :
          </span>
        ) : (
          <Casa key={i} digito={Number(c)} />
        ),
      )}
    </div>
  );
}
