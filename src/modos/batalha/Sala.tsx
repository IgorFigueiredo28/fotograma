import { useEffect, useRef, useState } from 'react';
import { useCena } from '../../cena';
import { Creditos } from '../../componentes/Creditos';
import { LegendaDupla } from '../../componentes/LegendaDupla';
import { Pagina } from '../../componentes/Pagina';
import { Palco } from '../../componentes/Palco';
import { Palpite } from '../../componentes/Palpite';
import { Pelicula } from '../../componentes/Pelicula';
import { Fileira, PlacarMeta, Raias, type Raia } from '../../componentes/Placar';
import { Timecode } from '../../componentes/Timecode';
import type { Perfil } from '../../lib/armazenamento';
import { corDoJogador } from '../../lib/jogadores';
import { FormularioDeAjustes, ResumoDeAjustes } from './Ajustes';
import { MAX_JOGADORES, type EstadoSala, type Jogador } from './tipos';
import { useSala, type Sala } from './useSala';

interface Props {
  codigo: string;
  perfil: Perfil;
  souHost: boolean;
  aoSair(): void;
}

function raiasDe(estado: EstadoSala): Raia[] {
  const projecionista = estado.fase === 'sala' || estado.fase === 'podio' ? '' : estado.rodada?.projecionista;
  return estado.jogadores.map((j) => ({
    id: j.id,
    nome: j.nome,
    cor: corDoJogador(j.cor),
    pontos: j.pontos,
    apagado: !j.online,
    nota: !j.online ? 'saiu' : j.id === projecionista ? 'projeta' : j.id === estado.host ? 'anfitrião' : undefined,
  }));
}

export function SalaDeBatalha({ codigo, perfil, souHost, aoSair }: Props) {
  const sala = useSala(codigo, perfil, souHost);
  const { estado } = sala;
  const eu = estado?.jogadores.find((j) => j.id === perfil.id);

  function sair() {
    if (souHost) sala.acao.encerrar();
    aoSair();
  }

  if (sala.erro || sala.conexao === 'falhou') {
    return (
      <Pagina modo="batalha">
        <section className="max-w-[62ch] pt-8">
          <h1 className="titulo text-2xl">Sala {codigo}</h1>
          <p role="alert" className="mt-4 text-lg">
            {sala.erro || 'Não deu para conectar à sala. Confira a conexão e tente de novo.'}
          </p>
          <button type="button" className="botao botao-primario mt-6" onClick={aoSair}>
            Voltar
          </button>
        </section>
      </Pagina>
    );
  }

  if (!estado || !eu) {
    return (
      <Pagina modo="batalha">
        <p role="status" className="pt-8 text-lg text-sussurro">
          Entrando na sala {codigo}
        </p>
      </Pagina>
    );
  }

  const { fase, rodada, ajustes } = estado;
  // O projecionista remonta quando o filme dele chega ou é trocado.
  const chaveDoJogo = rodada
    ? `${rodada.n}:${rodada.projecionista === perfil.id ? (sala.meuFilme?.filme.id ?? '') : ''}`
    : '';

  return (
    <Pagina
      modo="batalha"
      direita={<PlacarMeta meta={ajustes.meta} pontos={eu.pontos} cor={corDoJogador(eu.cor)} />}
    >
      {sala.hostFora && (
        <p role="status" className="mb-3 text-xs text-sussurro">
          O anfitrião perdeu a conexão. A partida continua quando ele voltar.
        </p>
      )}
      {sala.aviso && (
        <p role="status" className="mb-3 text-xs text-sussurro">
          {sala.aviso}
        </p>
      )}

      {fase === 'sala' && (
        <Saguao sala={sala} estado={estado} perfil={perfil} souHost={souHost} aoSair={sair} />
      )}
      {fase !== 'sala' && fase !== 'podio' && rodada && (
        <Jogo key={chaveDoJogo} sala={sala} estado={estado} perfil={perfil} souHost={souHost} />
      )}
      {fase === 'podio' && (
        <Podio sala={sala} estado={estado} perfil={perfil} souHost={souHost} aoSair={sair} />
      )}
    </Pagina>
  );
}

interface FaseProps {
  sala: Sala;
  estado: EstadoSala;
  perfil: Perfil;
  souHost: boolean;
}

/* ---------- Saguão: convite, jogadores e regras ---------- */

function Saguao({ sala, estado, perfil, souHost, aoSair }: FaseProps & { aoSair(): void }) {
  const [copiado, setCopiado] = useState(false);
  const online = estado.jogadores.filter((j) => j.online).length;
  const link = `${window.location.origin}${window.location.pathname}#/batalha/${estado.codigo}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt('Copie o link da sala:', link);
    }
  }

  return (
    <>
      <section className="pt-4 sm:pt-8">
        <h1 className="titulo display">
          Sala <span className="tracking-[0.06em]">{estado.codigo}</span>
        </h1>
        <p className="mt-3 max-w-[62ch] text-lg text-sussurro">
          Envie o link ou o código para quem vai jogar. {online} de {MAX_JOGADORES} na sala.
        </p>
        <button type="button" className="botao mt-5" onClick={copiar}>
          <span aria-live="polite">{copiado ? 'Link copiado' : 'Copiar link'}</span>
        </button>
      </section>

      <section className="mt-10">
        <h2 className="titulo mb-3 text-lg">Jogadores</h2>
        <Raias raias={raiasDe(estado)} meta={estado.ajustes.meta} euId={perfil.id} />
      </section>

      <section className="mt-10">
        <h2 className="titulo mb-3 text-lg">Regras da partida</h2>
        {souHost ? (
          <FormularioDeAjustes ajustes={estado.ajustes} aoMudar={sala.acao.ajustar} />
        ) : (
          <ResumoDeAjustes ajustes={estado.ajustes} />
        )}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {souHost && (
          <button
            type="button"
            className="botao botao-primario w-full sm:w-auto"
            disabled={online < 2 || sala.preparando}
            onClick={sala.acao.comecar}
          >
            {sala.preparando ? 'Preparando a sessão' : 'Começar'}
          </button>
        )}
        <button type="button" className="botao w-full sm:w-auto" onClick={aoSair}>
          {souHost ? 'Encerrar sala' : 'Sair da sala'}
        </button>
        <p className="w-full text-sussurro" role="status">
          {souHost
            ? online < 2
              ? 'Falta pelo menos mais um jogador. Envie o link da sala.'
              : ''
            : 'Aguardando o anfitrião começar.'}
        </p>
      </div>
    </>
  );
}

/* ---------- Rodada: escolha, cena e resultado ---------- */

function Jogo({ sala, estado, perfil, souHost }: FaseProps) {
  const r = estado.rodada!;
  const { fase, ajustes } = estado;
  const jogador = (id: string): Jogador | undefined => estado.jogadores.find((j) => j.id === id);
  const projecionista = jogador(r.projecionista);
  const souProj = r.projecionista === perfil.id;
  const meuFilme = souProj && sala.meuFilme?.rodada === r.n ? sala.meuFilme.filme : null;

  // Quem projeta monta o próprio filme desde já; os outros, só a cena liberada.
  const ref = souProj ? (meuFilme?.cena ?? null) : (r.cena?.ref ?? null);
  const cena = useCena(ref, souProj && fase === 'escolha' ? sala.acao.indisponivel : undefined);

  const [t, setT] = useState(0);
  const [tremor, setTremor] = useState(0);
  const [flash, setFlash] = useState(0);
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const tocou = useRef(false);

  // Cena liberada: toca sozinha para todos assim que o vídeo estiver pronto.
  useEffect(() => {
    if (fase !== 'cena' || !r.cena || tocou.current) return;
    if (cena.status === 'pronta' || cena.status === 'congelada') {
      tocou.current = true;
      cena.tocar(r.cena.t);
    }
  }, [fase, r.cena, cena.status, cena]);

  // Contagem local do tempo da rodada (o anfitrião é quem encerra de fato).
  useEffect(() => {
    if (fase !== 'cena') return;
    setInicio((i) => i ?? Date.now());
    const relogio = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(relogio);
  }, [fase]);

  const usadas = r.usadas[perfil.id] ?? 0;
  const usadasAntes = useRef(usadas);
  useEffect(() => {
    if (usadas > usadasAntes.current && r.resultado?.vencedor !== perfil.id) setTremor((n) => n + 1);
    usadasAntes.current = usadas;
  }, [usadas, r.resultado, perfil.id]);

  const venci = r.resultado?.vencedor === perfil.id;
  useEffect(() => {
    if (venci) setFlash((n) => n + 1);
  }, [venci]);

  const restante =
    inicio === null ? ajustes.tempo : Math.max(0, Math.ceil(ajustes.tempo - (agora - inicio) / 1000));
  const sobram = Math.max(0, ajustes.tentativas - usadas);
  const ocupada = cena.status === 'buscando' || cena.status === 'tocando';
  const nomeProj = projecionista?.nome ?? 'Alguém';

  let aviso = '';
  if (cena.status === 'buscando') aviso = 'Buscando o quadro';
  else if (souProj) {
    if (!meuFilme) aviso = 'Sorteando o seu filme';
    else if (cena.status === 'carregando') aviso = 'Carregando filme';
    else if (cena.status === 'falhou') aviso = 'Vídeo indisponível. Sorteando outro filme';
    else aviso = 'Escolha o momento na película e libere a cena.';
  } else if (fase === 'escolha') aviso = `${nomeProj} está escolhendo a cena`;
  else if (cena.status === 'falhou') aviso = 'O vídeo não carregou para você nesta rodada.';
  else aviso = 'Carregando a cena';

  const res = r.resultado;
  const fimDeJogo = estado.jogadores.some((j) => j.pontos >= ajustes.meta);

  return (
    <>
      <Palco
        cena={cena}
        cor={fase === 'resultado'}
        tremor={tremor}
        flash={flash}
        aviso={fase === 'resultado' ? '' : aviso}
        fundo={res?.filme.backdrop}
        aoRever={
          fase === 'cena' && r.cena && cena.status === 'congelada'
            ? () => cena.tocar(r.cena!.t)
            : undefined
        }
      >
        {souProj && meuFilme && fase !== 'resultado' && (
          <LegendaDupla sobrePalco pt={meuFilme.titlePt} en={meuFilme.titleEn} />
        )}
      </Palco>

      {res ? (
        <Creditos
          filme={res.filme}
          situacao={
            res.vencedor ? (
              <p className={venci ? 'text-acerto' : ''}>
                {venci ? 'Você acertou' : `${jogador(res.vencedor)?.nome ?? 'Alguém'} acertou`} e
                marca 1 ponto.
              </p>
            ) : (
              <p>
                Ninguém acertou. {res.motivo === 'tempo' ? 'O tempo acabou' : 'As tentativas acabaram'}{' '}
                e o ponto vai para {souProj ? 'você' : nomeProj}, que projetou.
              </p>
            )
          }
        >
          {souHost ? (
            <button type="button" className="botao botao-primario" onClick={sala.acao.avancar}>
              {fimDeJogo ? 'Ver pódio' : 'Próxima rodada'}
            </button>
          ) : (
            <p className="text-sussurro">
              {fimDeJogo ? 'O pódio já vem.' : 'A próxima rodada começa em instantes.'}
            </p>
          )}
        </Creditos>
      ) : souProj ? (
        fase === 'escolha' ? (
          <>
            <div className="mt-5 sm:mt-7">
              <Pelicula duracao={cena.duracao} valor={t} aoMudar={setT} />
            </div>
            <div className="mt-3 text-center">
              <Timecode segundos={t} apagado={cena.duracao <= 0} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-sussurro">
                Rodada <span className="cifra text-lg text-feixe">{r.n}</span>. Você projeta.
              </p>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  className="botao"
                  disabled={cena.duracao <= 0 || ocupada}
                  onClick={() => cena.tocar(t)}
                >
                  Testar trecho
                </button>
                <button
                  type="button"
                  className="botao botao-primario"
                  disabled={cena.duracao <= 0 || !cena.resolvida}
                  onClick={() => cena.resolvida && sala.acao.liberar(t, cena.resolvida)}
                >
                  Liberar cena
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mt-5 text-center">
              <Timecode segundos={r.cena?.t ?? 0} />
            </div>
            <p className="mt-3 text-sussurro">
              Cena liberada. Se ninguém acertar, o ponto é seu. Tempo{' '}
              <span className="cifra text-lg text-feixe">{restante} s</span>
            </p>
          </>
        )
      ) : (
        <>
          <div className="mt-5 text-center">
            <Timecode segundos={r.cena?.t ?? 0} apagado={fase !== 'cena'} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sussurro">
            <p>
              Rodada <span className="cifra text-lg text-feixe">{r.n}</span>. {nomeProj} projeta.
            </p>
            {fase === 'cena' && (
              <p className="ml-auto">
                tempo <span className="cifra ml-1 text-lg text-feixe">{restante} s</span>
              </p>
            )}
          </div>
          <div className="mt-4">
            <Palpite
              aoPalpitar={sala.acao.palpitar}
              desativado={fase !== 'cena' || sobram === 0}
              motivo={fase !== 'cena' ? 'Aguarde a cena' : 'Sem tentativas nesta rodada'}
              apoio={
                fase === 'cena'
                  ? sobram === 0
                    ? 'Suas tentativas acabaram. Aguarde o fim da rodada.'
                    : `${sobram} de ${ajustes.tentativas} ${ajustes.tentativas === 1 ? 'tentativa' : 'tentativas'}`
                  : undefined
              }
            />
          </div>
        </>
      )}

      {!res && r.palpites.length > 0 && (
        <section className="mt-6" aria-label="Palpites da rodada">
          <ul aria-live="polite" className="divide-y divide-penumbra border-y border-penumbra">
            {[...r.palpites].reverse().map((p, i) => {
              const quem = jogador(p.jogador);
              return (
                <li key={r.palpites.length - i} className="flex items-baseline gap-3 py-2">
                  <span
                    className="w-24 shrink-0 truncate font-semibold sm:w-36"
                    style={{ color: quem ? corDoJogador(quem.cor) : undefined }}
                  >
                    {quem?.nome ?? 'Alguém'}
                  </span>
                  <LegendaDupla pt={p.titlePt} en={p.titleEn} className="min-w-0 flex-1 leading-snug" />
                  <span className="shrink-0 text-xs text-erro">errou</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-label="Placar">
        <Raias raias={raiasDe(estado)} meta={ajustes.meta} euId={perfil.id} />
      </section>
    </>
  );
}

/* ---------- Pódio ---------- */

function Podio({ sala, estado, perfil, souHost, aoSair }: FaseProps & { aoSair(): void }) {
  const ordem = [...estado.jogadores].sort((a, b) => b.pontos - a.pontos);
  const campeao = ordem[0];
  const { meta } = estado.ajustes;
  const tamanhos = ['text-4xl', 'text-3xl', 'text-2xl'];

  return (
    <section className="pt-6 sm:pt-12">
      <h1 className="titulo display">Pódio</h1>
      <p className="mt-3 text-lg text-sussurro">
        {campeao.id === perfil.id ? 'Você bateu' : `${campeao.nome} bateu`} a meta de {meta}{' '}
        {meta === 1 ? 'ponto' : 'pontos'}.
      </p>
      <ol className="mt-8 divide-y divide-penumbra border-y border-penumbra">
        {ordem.map((j, i) => {
          const cor = corDoJogador(j.cor);
          return (
            <li key={j.id} className="flex items-center gap-4 py-3">
              <span
                className={`titulo w-16 shrink-0 sm:w-20 ${tamanhos[i] ?? 'text-lg text-sussurro'}`}
                style={i < 3 ? { color: cor } : undefined}
              >
                {i + 1}º
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold" style={{ color: cor }}>
                  {j.nome}
                  {j.id === perfil.id && <span className="font-medium text-sussurro"> (você)</span>}
                </span>
                <Fileira meta={meta} pontos={j.pontos} cor={cor} lider={i === 0} className="mt-1" />
              </span>
              <span className="cifra text-2xl" style={{ color: cor }}>
                {j.pontos}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-8 flex flex-wrap gap-3">
        {souHost ? (
          <button type="button" className="botao botao-primario" onClick={sala.acao.jogarDeNovo}>
            Jogar de novo
          </button>
        ) : (
          <p className="w-full text-sussurro">O anfitrião pode abrir uma nova partida.</p>
        )}
        <button type="button" className="botao" onClick={aoSair}>
          {souHost ? 'Encerrar sala' : 'Sair da sala'}
        </button>
      </div>
    </section>
  );
}
