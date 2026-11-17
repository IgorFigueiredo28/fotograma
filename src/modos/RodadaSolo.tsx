import { useEffect, useState, type ReactNode } from 'react';
import { useCena } from '../cena';
import { Creditos } from '../componentes/Creditos';
import { LegendaDupla } from '../componentes/LegendaDupla';
import { Palco } from '../componentes/Palco';
import { Palpite } from '../componentes/Palpite';
import { Pelicula, type Zona } from '../componentes/Pelicula';
import { Timecode } from '../componentes/Timecode';
import { lista } from '../lib/tempo';
import type { Movie, MovieLite } from '../lib/tipos';

export const CHANCES = 3;
/** Distância mínima, em segundos, entre os momentos de cada chance. */
export const DISTANCIA = 10;

export interface Desfecho {
  acertou: boolean;
  chance: number;
}

export interface Progresso {
  tempos: number[];
  palpites: MovieLite[];
}

interface Props {
  filme: Movie;
  /** Progresso salvo (Diário), para retomar depois de recarregar. */
  inicial?: Progresso;
  /** Rodada que já terminou antes de a página abrir. */
  encerrada?: Desfecho;
  aoProgredir?(p: Progresso): void;
  aoTerminar(d: Desfecho): void;
  /** A cena não carregou: quem chamou troca o filme. */
  aoIndisponivel(): void;
  /** Permite desistir do filme (Treino). */
  podePular?: boolean;
  /** Ao lado das chances (cronômetro do Treino). */
  lateral?: ReactNode;
  situacao(d: Desfecho): ReactNode;
  /** Depois da sinopse, no resultado. */
  acoes?: ReactNode;
}

/** As dicas se acumulam: gênero e década na chance 2; ano exato e direção na 3. */
function dica(filme: Movie, chance: number): { pt: string; en?: string } | null {
  if (chance < 2) return null;
  const generos = lista(filme.genres.slice(0, 3)) || 'Gênero não informado';
  if (chance === 2) {
    return {
      pt: generos,
      en: filme.year ? `Anos ${Math.floor(filme.year / 10) * 10}` : undefined,
    };
  }
  const direcao = filme.director ? `direção de ${filme.director}` : '';
  return { pt: generos, en: [filme.year, direcao].filter(Boolean).join(', ') || undefined };
}

/**
 * Uma rodada solo: três chances, cada uma com um momento novo e um palpite.
 * Diário e Treino usam este mesmo fluxo.
 */
export function RodadaSolo({
  filme,
  inicial,
  encerrada,
  aoProgredir,
  aoTerminar,
  aoIndisponivel,
  podePular,
  lateral,
  situacao,
  acoes,
}: Props) {
  const [tempos, setTempos] = useState<number[]>(inicial?.tempos ?? []);
  const [palpites, setPalpites] = useState<MovieLite[]>(inicial?.palpites ?? []);
  const [fim, setFim] = useState<Desfecho | null>(encerrada ?? null);
  const [t, setT] = useState(() => inicial?.tempos.at(-1) ?? 0);
  const [tremor, setTremor] = useState(0);
  const [flash, setFlash] = useState(0);

  // Rodada que já chegou encerrada não precisa montar a cena. Vale só o que
  // veio na montagem: terminar agora não pode desmontar o quadro que está na tela.
  const [chegouEncerrada] = useState(Boolean(encerrada));
  const cena = useCena(chegouEncerrada ? null : filme.cena, aoIndisponivel);

  useEffect(() => {
    if (!chegouEncerrada && !filme.cena) aoIndisponivel();
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chance = Math.min(CHANCES, palpites.length + 1);
  const pronta = cena.duracao > 0;
  const revelada = tempos.length >= chance;
  const anteriores = revelada ? tempos.slice(0, -1) : tempos;
  const ocupada = cena.status === 'buscando' || cena.status === 'tocando';

  // Quadro parado some ao recarregar a página: volta sozinho, sem pedir clique.
  useEffect(() => {
    if (!fim && revelada && cena.estatica && cena.status === 'pronta') {
      cena.tocar(tempos[tempos.length - 1]);
    }
  }, [fim, revelada, cena, tempos]);

  /*
   * Cada chance precisa de um momento novo: a pelo menos 10 s dos anteriores
   * e, quando a cena é em quadros, fora do trecho que mostra um quadro já visto.
   */
  const zonas: Zona[] = anteriores.map((p) => {
    const quadro = cena.trecho(p);
    return {
      de: Math.min(quadro?.de ?? p, p - DISTANCIA),
      ate: Math.max(quadro?.ate ?? p, p + DISTANCIA),
    };
  });
  const valido = anteriores.every((p) => {
    const quadro = cena.trecho(p);
    const longe = Math.abs(p - t) >= DISTANCIA;
    const outroQuadro = !quadro || t < quadro.de || t >= quadro.ate;
    return longe && outroQuadro;
  });

  function revelar() {
    if (!pronta || revelada || !valido) return;
    const novos = [...tempos, t];
    setTempos(novos);
    aoProgredir?.({ tempos: novos, palpites });
    cena.tocar(t);
  }

  function terminar(d: Desfecho) {
    setFim(d);
    aoTerminar(d);
  }

  function palpitar(palpite: MovieLite) {
    if (!revelada || fim) return;
    if (palpite.id === filme.id) {
      setFlash((n) => n + 1);
      terminar({ acertou: true, chance });
      return;
    }
    const novos = [...palpites, palpite];
    setPalpites(novos);
    setTremor((n) => n + 1);
    // A próxima chance parte do momento que acabou de ser usado.
    setT(tempos[tempos.length - 1]);
    if (novos.length >= CHANCES) terminar({ acertou: false, chance: CHANCES });
    else aoProgredir?.({ tempos, palpites: novos });
  }

  // Com o quadro revelado, fita e timecode mostram exatamente o momento confirmado.
  const mostrado = revelada ? tempos[tempos.length - 1] : t;
  const legenda = fim ? null : dica(filme, chance);

  let aviso = '';
  if (!fim) {
    if (cena.status === 'carregando' || cena.status === 'vazia') aviso = 'Carregando filme';
    else if (cena.status === 'buscando') aviso = 'Revelando o quadro';
    else if (cena.status === 'falhou') aviso = 'Imagem indisponível. Trocando de filme';
    else if (revelada) aviso = 'Quadro já revelado. Use Rever para ver de novo.';
    else if (chance === 1) aviso = 'Arraste a película e revele um quadro do filme.';
    else aviso = 'Escolha outro momento na película.';
  }

  // Só vídeo precisa de "Rever"; quadro parado continua na tela.
  const podeRever = !fim && revelada && pronta && !ocupada && !cena.estatica;

  return (
    <>
      <Palco
        cena={cena}
        cor={Boolean(fim)}
        tremor={tremor}
        flash={flash}
        aviso={aviso}
        fundo={filme.backdrop}
        aoRever={podeRever ? () => cena.tocar(tempos[tempos.length - 1]) : undefined}
      >
        {legenda && <LegendaDupla sobrePalco pt={legenda.pt} en={legenda.en} />}
      </Palco>

      {fim ? (
        <Creditos filme={filme} situacao={situacao(fim)}>
          {acoes}
        </Creditos>
      ) : (
        <>
          <div className="mt-5 sm:mt-7">
            <Pelicula
              duracao={cena.duracao}
              valor={mostrado}
              aoMudar={setT}
              travada={revelada}
              zonas={zonas}
            />
          </div>
          <div className="mt-3 text-center">
            <Timecode segundos={mostrado} apagado={!pronta} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-sussurro">
              <span className="sr-only">
                Chance {chance} de {CHANCES}
              </span>
              <span aria-hidden="true">
                chances{' '}
                {Array.from({ length: CHANCES }, (_, i) => {
                  const n = i + 1;
                  const estado = n < chance ? 'usada' : n === chance ? 'atual' : 'futura';
                  return (
                    <span
                      key={n}
                      className={`cifra ml-3 text-lg transition-colors duration-300 ${
                        estado === 'atual'
                          ? 'text-legenda'
                          : estado === 'usada'
                            ? 'text-sussurro/60 line-through'
                            : 'text-feixe'
                      }`}
                    >
                      {n}
                    </span>
                  );
                })}
              </span>
            </p>
            {lateral}
            <div className="ml-auto flex gap-2">
              {podePular && (
                <button
                  type="button"
                  className="botao"
                  onClick={() => terminar({ acertou: false, chance })}
                >
                  Pular filme
                </button>
              )}
              <button
                type="button"
                className="botao botao-primario"
                onClick={revelar}
                disabled={!pronta || revelada || !valido}
              >
                Revelar quadro
              </button>
            </div>
          </div>

          <div className="mt-3 min-h-6 text-xs text-sussurro" aria-live="polite">
            {!revelada && !valido && (
              <p>Escolha um momento fora das áreas riscadas: elas levam a quadros que você já viu.</p>
            )}
            {palpites.length > 0 && (
              <p>
                Já tentou:{' '}
                {palpites.map((p, i) => (
                  <span key={`${p.id}-${i}`} className="text-feixe">
                    {i > 0 && ', '}
                    {p.titlePt}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="sm:mt-3">
            <Palpite
              aoPalpitar={palpitar}
              desativado={!revelada}
              motivo="Revele o quadro para palpitar"
            />
          </div>
        </>
      )}
    </>
  );
}
