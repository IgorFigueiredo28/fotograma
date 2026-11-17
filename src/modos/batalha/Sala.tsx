import { useEffect, useRef, useState } from 'react';
import { CLIPE, useCena } from '../../cena';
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
    nota: !j.online ? 'saiu' : j.id === projecionista ? 'escolhe' : j.id === estado.host ? 'anfitrião' : undefined,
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
  // Outro filme na mesma rodada (imagem indisponível) remonta a tela do jogo.
  const chaveDoJogo = rodada ? `${rodada.n}:${JSON.stringify(rodada.ref).length}:${JSON.stringify(rodada.ref).slice(0, 80)}` : '';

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

/* ---------- Rodada: escolha do momento, quadro e resultado ---------- */

function Jogo({ sala, estado, perfil, souHost }: FaseProps) {
  const r = estado.rodada!;
  const { fase, ajustes } = estado;
  const jogador = (id: string): Jogador | undefined => estado.jogadores.find((j) => j.id === id);
  // Quem escolhe o momento não sabe o filme: palpita junto com os outros.
  const souDaVez = r.projecionista === perfil.id;
  const nomeDaVez = jogador(r.projecionista)?.nome ?? 'Alguém';

  // Todos montam a cena desde já, para o quadro aparecer ao mesmo tempo.
  const cena = useCena(r.ref, souDaVez && fase === 'escolha' ? sala.acao.indisponivel : undefined);

  const [t, setT] = useState(0);
  const [tremor, setTremor] = useState(0);
  const [flash, setFlash] = useState(0);
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const mostrou = useRef(false);

  // Momento confirmado: o quadro aparece para todos assim que a cena estiver pronta.
  useEffect(() => {
    if (r.t === null || mostrou.current) return;
    if (cena.status === 'pronta' || cena.status === 'congelada') {
      mostrou.current = true;
      cena.tocar(r.t);
    }
  }, [r.t, cena.status, cena]);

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
  const pronta = cena.duracao > 0;

  let aviso = '';
  if (cena.status === 'carregando' || cena.status === 'vazia') aviso = 'Carregando filme';
  else if (cena.status === 'buscando') aviso = 'Revelando o quadro';
  else if (cena.status === 'falhou') {
    aviso =
      souDaVez && fase === 'escolha'
        ? 'Imagem indisponível. Sorteando outro filme'
        : 'A imagem não carregou para você nesta rodada.';
  } else if (fase === 'escolha') {
    aviso = souDaVez
      ? 'Escolha um momento na película. Você também não sabe qual é o filme.'
      : `${nomeDaVez} está escolhendo o momento`;
  }

  const res = r.resultado;
  const fimDeJogo = estado.jogadores.some((j) => j.pontos >= ajustes.meta);
  const escolhendo = souDaVez && fase === 'escolha';
  const umaChance = ajustes.tentativas === 1;

  let apoio: string | undefined;
  if (fase === 'cena') {
    if (sobram === 0) {
      apoio = umaChance
        ? 'Você já usou sua chance. Aguarde o fim da rodada.'
        : 'Suas tentativas acabaram. Aguarde o fim da rodada.';
    } else {
      apoio = umaChance ? 'Uma chance só. Pense antes de palpitar.' : `${sobram} de ${ajustes.tentativas} tentativas`;
    }
  }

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
          fase === 'cena' && r.t !== null && cena.status === 'congelada' && !cena.estatica
            ? () => cena.tocar(r.t!)
            : undefined
        }
      />

      {res ? (
        <Creditos
          filme={res.filme}
          situacao={
            res.vencedor ? (
              <p className={venci ? 'text-acerto' : ''}>
                {venci ? 'Você acertou' : `${jogador(res.vencedor)?.nome ?? 'Alguém'} acertou`}
                {res.porColetanea ? ' pela coletânea' : ''} e marca 1 ponto.
              </p>
            ) : (
              <p>
                Ninguém acertou. {res.motivo === 'tempo' ? 'O tempo acabou' : 'As chances acabaram'} e
                ninguém pontua.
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
      ) : (
        <>
          {escolhendo && (
            <div className="mt-5 sm:mt-7">
              <Pelicula
                duracao={cena.duracao}
                valor={t}
                aoMudar={setT}
                reserva={cena.estatica ? 0 : CLIPE}
              />
            </div>
          )}
          <div className={`text-center ${escolhendo ? 'mt-3' : 'mt-5'}`}>
            <Timecode
              segundos={escolhendo ? t : (r.t ?? 0)}
              apagado={escolhendo ? !pronta : fase !== 'cena'}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-sussurro">
              Rodada <span className="cifra text-lg text-feixe">{r.n}</span>.{' '}
              {souDaVez ? 'Você escolhe o momento.' : `${nomeDaVez} escolhe o momento.`}
            </p>
            {fase === 'cena' && (
              <p className="ml-auto text-sussurro">
                tempo <span className="cifra ml-1 text-lg text-feixe">{restante} s</span>
              </p>
            )}
            {escolhendo && (
              <button
                type="button"
                className="botao botao-primario ml-auto"
                disabled={!pronta}
                onClick={() => sala.acao.liberar(t)}
              >
                Revelar quadro
              </button>
            )}
          </div>

          <div className="mt-4">
            <Palpite
              aoPalpitar={sala.acao.palpitar}
              desativado={fase !== 'cena' || sobram === 0}
              motivo={fase !== 'cena' ? 'Aguarde o quadro' : 'Sem chances nesta rodada'}
              apoio={apoio}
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
