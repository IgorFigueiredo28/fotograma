import { normalizar } from '../lib/tempo';

interface Props {
  pt: string;
  en?: string;
  /** Sobre o palco, o texto ganha sombra para ler em qualquer imagem. */
  sobrePalco?: boolean;
  className?: string;
}

/**
 * Como legenda de cinema em duas línguas: português em cima, inglês embaixo.
 * Se os dois títulos forem iguais, mostra só um.
 */
export function LegendaDupla({ pt, en, sobrePalco, className = '' }: Props) {
  const repetido = !en || normalizar(pt) === normalizar(en);
  return (
    <span className={`block ${sobrePalco ? 'sobre-palco' : ''} ${className}`}>
      <span className="block font-semibold text-feixe">{pt}</span>
      {!repetido && (
        <span lang="en" className="block font-medium text-legenda">
          {en}
        </span>
      )}
    </span>
  );
}
