import { useEffect, useRef, useState } from 'react';
import { NotaDemonstracao, Pagina } from '../componentes/Pagina';
import { PlacarMeta } from '../componentes/Placar';
import { SeletorMeta } from '../componentes/SeletorMeta';
import { gravarRecordes, lerRecordes, useMeta } from '../lib/armazenamento';
import { obterCatalogo } from '../lib/catalogo';
import { sortearFilme } from '../lib/sorteio';
import { relogio } from '../lib/tempo';
import type { Movie } from '../lib/tipos';
import { RodadaSolo, type Desfecho } from './RodadaSolo';

const MAX_TROCAS = 4;

export function Treino() {
  const [meta, setMeta] = useMeta();
  const [jogando, setJogando] = useState(false);
  const [pontos, setPontos] = useState(0);
  const [rodadas, setRodadas] = useState(0);
  const [filme, setFilme] = useState<Movie | null>(null);
  const [rodadaAberta, setRodadaAberta] = useState(false);
  const [falha, setFalha] = useState('');
  const [aviso, setAviso] = useState('');
  const [demonstracao, setDemonstracao] = useState(false);
  const [inicio, setInicio] = useState(0);
  const [agora, setAgora] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [recordes, setRecordes] = useState(lerRecordes);
  const [novoRecorde, setNovoRecorde] = useState(false);
  const vistos = useRef(new Set<number>());
  const trocas = useRef(0);

  const acabou = total !== null;

  // O relógio corre do primeiro filme até a meta.
  useEffect(() => {
    if (!jogando || acabou) return;
    const t = setInterval(() => setAgora(Date.now()), 500);
    return () => clearInterval(t);
  }, [jogando, acabou]);

  async function proximo() {
    setFilme(null);
    setFalha('');
    try {
      const cat = await obterCatalogo();
      setDemonstracao(cat.modo === 'mock');
      setFilme(await sortearFilme(cat, vistos.current));
      setRodadaAberta(true);
    } catch {
      setFalha('Não deu para sortear um filme. Confira a conexão e tente de novo.');
    }
  }

  function comecar() {
    vistos.current.clear();
    trocas.current = 0;
    setPontos(0);
    setRodadas(0);
    setTotal(null);
    setNovoRecorde(false);
    setAviso('');
    setInicio(Date.now());
    setAgora(Date.now());
    setJogando(true);
    void proximo();
  }

  function terminar(d: Desfecho) {
    trocas.current = 0;
    setAviso('');
    setRodadaAberta(false);
    setRodadas((n) => n + 1);
    if (!d.acertou) return;
    const novos = pontos + 1;
    setPontos(novos);
    if (novos < meta) return;
    const tempo = Date.now() - inicio;
    setTotal(tempo);
    const anterior = recordes[meta];
    if (!anterior || tempo < anterior) {
      const atualizados = { ...recordes, [meta]: tempo };
      setRecordes(atualizados);
      gravarRecordes(atualizados);
      setNovoRecorde(Boolean(anterior));
    }
  }

  function trocarFilme() {
    trocas.current += 1;
    if (trocas.current > MAX_TROCAS) {
      setFilme(null);
      setFalha('A imagem do filme não carregou. Confira a conexão e tente de novo.');
      return;
    }
    setAviso('Imagem indisponível. Trocamos de filme.');
    void proximo();
  }

  const decorrido = total ?? Math.max(0, agora - inicio);
  const recorde = recordes[meta];

  return (
    <Pagina modo="treino" direita={<PlacarMeta meta={meta} pontos={jogando ? pontos : 0} />}>
      {!jogando ? (
        <section className="max-w-[62ch] pt-6 sm:pt-12">
          <h1 className="titulo display">Treino</h1>
          <p className="mt-4 text-lg text-sussurro">
            Rodadas livres até bater a meta. O relógio corre desde o primeiro filme.
          </p>
          <h2 className="mb-3 mt-10 font-semibold">Meta de pontos</h2>
          <SeletorMeta valor={meta} aoMudar={setMeta} />
          <button type="button" className="botao botao-primario mt-8 w-full sm:w-auto" onClick={comecar}>
            Começar
          </button>
          {recorde && (
            <p className="mt-8 text-sussurro">
              Seu melhor tempo com meta {meta}:{' '}
              <span className="cifra text-lg text-feixe">{relogio(recorde)}</span>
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
                  void proximo();
                }}
              >
                Tentar de novo
              </button>
            </section>
          ) : filme ? (
            <RodadaSolo
              key={filme.id}
              filme={filme}
              aoTerminar={terminar}
              aoIndisponivel={trocarFilme}
              podePular
              lateral={
                <p className="text-sussurro">
                  tempo <span className="cifra ml-1 text-lg text-feixe">{relogio(decorrido)}</span>
                </p>
              }
              situacao={(d) =>
                acabou ? (
                  <>
                    <p className="text-acerto">Meta batida em {relogio(total ?? 0)}.</p>
                    <p className="mt-1 text-base font-medium text-sussurro">
                      {pontos} {pontos === 1 ? 'acerto' : 'acertos'} em {rodadas}{' '}
                      {rodadas === 1 ? 'filme' : 'filmes'}.
                      {novoRecorde && ' É o seu novo recorde.'}
                    </p>
                  </>
                ) : (
                  <p className={d.acertou ? 'text-acerto' : 'text-erro'}>
                    {d.acertou ? `Acertou na chance ${d.chance}.` : 'Não foi desta vez.'}
                  </p>
                )
              }
              acoes={
                acabou ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="botao botao-primario" onClick={comecar}>
                      Jogar de novo
                    </button>
                    <button type="button" className="botao" onClick={() => setJogando(false)}>
                      Mudar a meta
                    </button>
                  </div>
                ) : (
                  !rodadaAberta && (
                    <button type="button" className="botao botao-primario" onClick={() => void proximo()}>
                      Próximo filme
                    </button>
                  )
                )
              }
            />
          ) : (
            <div className="palco max-sm:-mx-4 max-sm:w-auto max-sm:max-w-none">
              <div className="quadro-vazio">
                <p role="status" className="text-sussurro">
                  Sorteando filme
                </p>
              </div>
            </div>
          )}
        </>
      )}
      {demonstracao && <NotaDemonstracao />}
    </Pagina>
  );
}
