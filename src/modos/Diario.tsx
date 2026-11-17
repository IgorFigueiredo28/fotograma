import { useEffect, useRef, useState } from 'react';
import { LegendaDupla } from '../componentes/LegendaDupla';
import { NotaDemonstracao, Pagina } from '../componentes/Pagina';
import { PlacarMeta } from '../componentes/Placar';
import { SeletorMeta } from '../componentes/SeletorMeta';
import {
  gravarDiario,
  lerDiario,
  useMeta,
  type DiarioSalvo,
  type RegistroDia,
} from '../lib/armazenamento';
import { obterCatalogo } from '../lib/catalogo';
import { candidatosDoDia, dataLocal, diaAnterior } from '../lib/sorteio';
import type { Movie } from '../lib/tipos';
import { CHANCES, RodadaSolo, type Desfecho, type Progresso } from './RodadaSolo';

/** Trocas seguidas por imagem indisponível antes de desistir e avisar. */
const MAX_TROCAS = 4;

function dataCurta(data: string): string {
  const [, m, d] = data.split('-');
  return `${d}/${m}`;
}

function dias(n: number): string {
  return n === 1 ? '1 dia' : `${n} dias`;
}

/** A sequência só vale se o último acerto foi hoje ou ontem. */
function sequenciaViva(salvo: DiarioSalvo, hoje: string): number {
  const ultimo = salvo.historico.at(-1);
  if (!ultimo?.acertou) return 0;
  return ultimo.data === hoje || ultimo.data === diaAnterior(hoje) ? salvo.sequencia : 0;
}

export function Diario() {
  const hoje = useRef(dataLocal()).current;
  const [meta, setMeta] = useMeta();
  const [salvo, setSalvo] = useState(lerDiario);
  const registro = salvo.historico.find((r) => r.data === hoje);
  const andamento = salvo.andamento?.data === hoje ? salvo.andamento : null;

  const [iniciado, setIniciado] = useState(Boolean(registro || andamento));
  const [filme, setFilme] = useState<Movie | null>(null);
  const [demonstracao, setDemonstracao] = useState(false);
  const [falha, setFalha] = useState('');
  const [aviso, setAviso] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const pulo = useRef(andamento?.pulo ?? 0);
  const trocas = useRef(0);

  function persistir(novo: DiarioSalvo) {
    setSalvo(novo);
    gravarDiario(novo);
  }

  // Carrega o filme do dia: o já registrado, o que estava em andamento ou o próximo candidato.
  useEffect(() => {
    if (!iniciado) return;
    let vivo = true;
    setFalha('');
    (async () => {
      try {
        const cat = await obterCatalogo();
        if (!vivo) return;
        setDemonstracao(cat.modo === 'mock');
        const atual = lerDiario();
        const feito = atual.historico.find((r) => r.data === hoje);
        const emCurso = atual.andamento?.data === hoje ? atual.andamento : null;
        const fixo = feito?.id ?? (emCurso && emCurso.pulo === pulo.current ? emCurso.id : null);
        if (fixo) {
          const f = await cat.filme(fixo);
          if (vivo) setFilme(f);
          return;
        }
        const candidatos = await candidatosDoDia(cat, hoje);
        for (let i = pulo.current; i < candidatos.length; i++) {
          const f = await cat.filme(candidatos[i].id).catch(() => null);
          if (!vivo) return;
          if (f?.cena) {
            pulo.current = i;
            persistir({
              ...lerDiario(),
              andamento: { data: hoje, id: f.id, pulo: i, tempos: [], palpites: [] },
            });
            setFilme(f);
            return;
          }
        }
        throw new Error('sem candidatos');
      } catch {
        if (vivo) setFalha('Não deu para carregar o filme de hoje. Confira a conexão e tente de novo.');
      }
    })();
    return () => {
      vivo = false;
    };
  }, [iniciado, tentativa, hoje]);

  function comecar() {
    // Meta batida no ciclo anterior: o placar recomeça.
    if (salvo.ciclo.pontos >= meta) persistir({ ...salvo, ciclo: { pontos: 0, dias: 0 } });
    setIniciado(true);
  }

  function progredir(p: Progresso) {
    if (!filme) return;
    persistir({
      ...lerDiario(),
      andamento: { data: hoje, id: filme.id, pulo: pulo.current, ...p },
    });
  }

  function terminar(d: Desfecho) {
    if (!filme) return;
    trocas.current = 0;
    const atual = lerDiario();
    // A sequência continua só se o último dia jogado foi ontem, com acerto.
    const ultimo = atual.historico.filter((r) => r.data !== hoje).at(-1);
    const viva = ultimo?.acertou && ultimo.data === diaAnterior(hoje) ? atual.sequencia : 0;
    const sequencia = d.acertou ? viva + 1 : 0;
    const novo: RegistroDia = {
      data: hoje,
      id: filme.id,
      titlePt: filme.titlePt,
      titleEn: filme.titleEn,
      acertou: d.acertou,
      chance: d.chance,
    };
    persistir({
      historico: [...atual.historico.filter((r) => r.data !== hoje), novo],
      sequencia,
      melhor: Math.max(atual.melhor, sequencia),
      ciclo: {
        pontos: atual.ciclo.pontos + (d.acertou ? 1 : 0),
        dias: atual.ciclo.dias + 1,
      },
      andamento: null,
    });
  }

  function trocarFilme() {
    trocas.current += 1;
    if (trocas.current > MAX_TROCAS) {
      setFilme(null);
      setFalha('A imagem do filme não carregou. Confira a conexão e tente de novo.');
      return;
    }
    pulo.current += 1;
    persistir({ ...lerDiario(), andamento: null });
    setAviso('Imagem indisponível. Trocamos o filme de hoje.');
    setFilme(null);
    setTentativa((n) => n + 1);
  }

  const sequencia = sequenciaViva(salvo, hoje);
  const pontosCiclo = Math.min(salvo.ciclo.pontos, meta);
  const metaBatida = Boolean(registro?.acertou) && salvo.ciclo.pontos >= meta;
  const anteriores = salvo.historico.filter((r) => r.data !== hoje).slice(-10).reverse();

  return (
    <Pagina modo="diario" direita={<PlacarMeta meta={meta} pontos={pontosCiclo} />}>
      {!iniciado ? (
        <section className="max-w-[62ch] pt-6 sm:pt-12">
          <h1 className="titulo display">O filme de hoje</h1>
          <p className="mt-4 text-lg text-sussurro">
            Três chances. Em cada uma, você escolhe um momento novo, vê um quadro do filme e dá um palpite.
          </p>
          <h2 className="mt-10 font-semibold">Meta de pontos</h2>
          <p className="mb-3 text-sussurro">Cada dia certo vale 1 ponto.</p>
          <SeletorMeta valor={meta} aoMudar={setMeta} />
          <button type="button" className="botao botao-primario mt-8 w-full sm:w-auto" onClick={comecar}>
            Começar
          </button>
          {salvo.historico.length > 0 && (
            <p className="mt-8 text-sussurro">
              Sequência atual de <span className="cifra text-feixe">{dias(sequencia)}</span>. Melhor
              marca: <span className="cifra text-feixe">{dias(salvo.melhor)}</span>.
            </p>
          )}
        </section>
      ) : (
        <>
          {aviso && (
            <p role="status" className="mb-3 text-xs text-sussurro">
              {aviso}
            </p>
          )}
          {falha ? (
            <section className="pt-8">
              <p role="alert" className="max-w-[62ch] text-lg">
                {falha}
              </p>
              <button
                type="button"
                className="botao botao-primario mt-5"
                onClick={() => {
                  trocas.current = 0;
                  setTentativa((n) => n + 1);
                }}
              >
                Tentar de novo
              </button>
            </section>
          ) : filme ? (
            <RodadaSolo
              key={filme.id}
              filme={filme}
              inicial={andamento && andamento.id === filme.id ? andamento : undefined}
              encerrada={registro ? { acertou: registro.acertou, chance: registro.chance } : undefined}
              aoProgredir={progredir}
              aoTerminar={terminar}
              aoIndisponivel={trocarFilme}
              situacao={(d) => (
                <>
                  <p className={d.acertou ? 'text-acerto' : 'text-erro'}>
                    {d.acertou
                      ? `Acertou na chance ${d.chance} de ${CHANCES}.`
                      : 'Não foi desta vez.'}
                  </p>
                  <p className="mt-1 text-base font-medium text-sussurro">
                    {d.acertou
                      ? `Sequência de ${dias(sequencia)}.`
                      : 'A sequência recomeça amanhã.'}{' '}
                    {metaBatida &&
                      `Meta batida: ${meta} ${meta === 1 ? 'ponto' : 'pontos'} em ${dias(salvo.ciclo.dias)}. `}
                    Amanhã tem filme novo.
                  </p>
                </>
              )}
              acoes={
                <a href="#/treino" className="botao">
                  Continuar no treino
                </a>
              }
            />
          ) : (
            <div className="palco max-sm:-mx-4 max-sm:w-auto max-sm:max-w-none">
              <div className="quadro-vazio">
                <p role="status" className="text-sussurro">
                  Carregando filme
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {anteriores.length > 0 && (
        <section className="mt-14 max-w-[62ch]">
          <h2 className="titulo text-lg">Dias anteriores</h2>
          <ol className="mt-3 divide-y divide-penumbra border-y border-penumbra">
            {anteriores.map((r) => (
              <li key={r.data} className="flex items-center gap-4 py-3">
                <span className="cifra w-12 shrink-0 text-sussurro">{dataCurta(r.data)}</span>
                <LegendaDupla pt={r.titlePt} en={r.titleEn} className="min-w-0 flex-1 leading-snug" />
                <span className={`shrink-0 text-xs ${r.acertou ? 'text-acerto' : 'text-sussurro'}`}>
                  {r.acertou ? `chance ${r.chance}` : 'não acertou'}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {demonstracao && <NotaDemonstracao />}
    </Pagina>
  );
}
