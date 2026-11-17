import { useEffect, useId, useState } from 'react';
import { SeletorMeta } from '../../componentes/SeletorMeta';
import { obterCatalogo } from '../../lib/catalogo';
import { lista } from '../../lib/tempo';
import type { Colecao, Genero } from '../../lib/tipos';
import { TEMPOS, type Ajustes } from './tipos';

const ANO_ATUAL = new Date().getFullYear();

function Linha({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 py-5 sm:grid-cols-[11rem_1fr] sm:gap-6">
      <h3 className="pt-3 font-semibold sm:pt-3">{titulo}</h3>
      <div>{children}</div>
    </div>
  );
}

function BuscaDeColecoes({
  escolhidas,
  aoMudar,
}: {
  escolhidas: Colecao[];
  aoMudar(c: Colecao[]): void;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<Colecao[] | null>(null);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) {
      setAchadas(null);
      return;
    }
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const cat = await obterCatalogo();
        const r = await cat.buscarColecoes(q, controle.signal);
        if (!controle.signal.aborted) setAchadas(r);
      } catch {
        // busca cancelada
      }
    }, 200);
    return () => {
      clearTimeout(espera);
      controle.abort();
    };
  }, [texto]);

  const novas = achadas?.filter((c) => !escolhidas.some((e) => e.id === c.id)) ?? [];

  return (
    <div>
      {escolhidas.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {escolhidas.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="opcao gap-2"
                aria-pressed="true"
                aria-label={`Remover ${c.nome}`}
                onClick={() => aoMudar(escolhidas.filter((e) => e.id !== c.id))}
              >
                {c.nome}
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={id} className="sr-only">
        Buscar coletânea
      </label>
      <input
        id={id}
        className="campo sm:max-w-sm"
        placeholder="Buscar coletânea, como Matrix"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      <div aria-live="polite">
        {achadas && novas.length > 0 && (
          <ul className="mt-2 divide-y divide-penumbra border-y border-penumbra sm:max-w-sm">
            {novas.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between gap-3 text-left hover:text-legenda"
                  onClick={() => {
                    aoMudar([...escolhidas, c]);
                    setTexto('');
                  }}
                >
                  {c.nome}
                  <span className="text-sussurro">Adicionar</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {achadas && novas.length === 0 && (
          <p className="mt-2 text-xs text-sussurro">
            Nenhuma coletânea nova com esse nome. Tente outro termo.
          </p>
        )}
      </div>
    </div>
  );
}

/** Formulário do anfitrião. Cada mudança vale na hora para a sala toda. */
export function FormularioDeAjustes({
  ajustes: a,
  aoMudar,
}: {
  ajustes: Ajustes;
  aoMudar(parcial: Partial<Ajustes>): void;
}) {
  const [generos, setGeneros] = useState<Genero[]>([]);

  useEffect(() => {
    let vivo = true;
    obterCatalogo()
      .then((cat) => cat.generos())
      .then((g) => vivo && setGeneros(g))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  const alternarGenero = (id: number) =>
    aoMudar({
      generos: a.generos.includes(id) ? a.generos.filter((g) => g !== id) : [...a.generos, id],
    });

  const ano = (texto: string, padrao: number) => {
    const n = Number(texto);
    return Number.isFinite(n) && n >= 1900 && n <= ANO_ATUAL ? Math.round(n) : padrao;
  };

  const soColecoes = a.soColecoes && a.colecoes.length > 0;

  return (
    <div className="divide-y divide-penumbra border-y border-penumbra">
      <Linha titulo="Meta de pontos">
        <SeletorMeta valor={a.meta} aoMudar={(meta) => aoMudar({ meta })} />
      </Linha>

      <Linha titulo="Coletâneas">
        <BuscaDeColecoes escolhidas={a.colecoes} aoMudar={(colecoes) => aoMudar({ colecoes })} />
        {a.colecoes.length > 0 && (
          <label className="mt-3 flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              className="h-5 w-5 accent-(--legenda)"
              checked={a.soColecoes}
              onChange={(e) => aoMudar({ soColecoes: e.target.checked })}
            />
            Sortear só destas coletâneas
          </label>
        )}
      </Linha>

      <Linha titulo="Gêneros">
        <div
          role="group"
          aria-label="Gêneros"
          className={`flex flex-wrap gap-2 ${soColecoes ? 'opacity-45' : ''}`}
        >
          {generos.map((g) => (
            <button
              key={g.id}
              type="button"
              className="opcao font-medium"
              aria-pressed={a.generos.includes(g.id)}
              disabled={soColecoes}
              onClick={() => alternarGenero(g.id)}
            >
              {g.nome}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-sussurro">Sem nenhum marcado, vale qualquer gênero.</p>
      </Linha>

      <Linha titulo="Anos">
        <div className="flex items-center gap-3">
          <input
            className="campo cifra w-24 text-lg"
            type="number"
            aria-label="Ano inicial"
            min={1900}
            max={a.anoMax}
            value={a.anoMin}
            disabled={soColecoes}
            onChange={(e) => aoMudar({ anoMin: Math.min(ano(e.target.value, a.anoMin), a.anoMax) })}
          />
          <span className="text-sussurro">até</span>
          <input
            className="campo cifra w-24 text-lg"
            type="number"
            aria-label="Ano final"
            min={a.anoMin}
            max={ANO_ATUAL}
            value={a.anoMax}
            disabled={soColecoes}
            onChange={(e) => aoMudar({ anoMax: Math.max(ano(e.target.value, a.anoMax), a.anoMin) })}
          />
        </div>
      </Linha>

      <Linha titulo="Nota mínima">
        <div className="flex min-h-12 items-center gap-4">
          <input
            type="range"
            className="h-12 w-full sm:max-w-xs"
            aria-label="Nota mínima no TMDB"
            min={0}
            max={9}
            step={0.5}
            value={a.notaMin}
            disabled={soColecoes}
            onChange={(e) => aoMudar({ notaMin: Number(e.target.value) })}
          />
          <output className="cifra w-10 text-lg">{a.notaMin.toFixed(1).replace('.', ',')}</output>
        </div>
      </Linha>

      <Linha titulo="O que vale como acerto">
        <div role="group" aria-label="O que vale como acerto" className="flex flex-wrap gap-2">
          <button
            type="button"
            className="opcao font-medium"
            aria-pressed={!a.acertoPorColetanea}
            onClick={() => aoMudar({ acertoPorColetanea: false })}
          >
            Só o filme exato
          </button>
          <button
            type="button"
            className="opcao font-medium"
            aria-pressed={a.acertoPorColetanea}
            onClick={() => aoMudar({ acertoPorColetanea: true })}
          >
            Qualquer filme da coletânea
          </button>
        </div>
        <p className="mt-2 text-xs text-sussurro">
          {a.acertoPorColetanea
            ? 'Se o filme é Velozes e Furiosos 10, palpitar o 9 também acerta.'
            : 'Se o filme é Velozes e Furiosos 10, palpitar o 9 conta como erro.'}
        </p>
      </Linha>

      <Linha titulo="Tentativas por jogador">
        <div role="group" aria-label="Tentativas por jogador" className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button
              key={n}
              type="button"
              className="opcao cifra text-lg"
              aria-pressed={a.tentativas === n}
              onClick={() => aoMudar({ tentativas: n })}
            >
              {n}
            </button>
          ))}
        </div>
      </Linha>

      <Linha titulo="Tempo por rodada">
        <div role="group" aria-label="Tempo por rodada" className="flex flex-wrap gap-2">
          {TEMPOS.map((s) => (
            <button
              key={s}
              type="button"
              className="opcao cifra text-lg"
              aria-pressed={a.tempo === s}
              onClick={() => aoMudar({ tempo: s })}
            >
              {s} s
            </button>
          ))}
        </div>
      </Linha>
    </div>
  );
}

/** O que os convidados veem enquanto o anfitrião ajusta. */
export function ResumoDeAjustes({ ajustes: a }: { ajustes: Ajustes }) {
  const [generos, setGeneros] = useState<Genero[]>([]);
  useEffect(() => {
    let vivo = true;
    obterCatalogo()
      .then((cat) => cat.generos())
      .then((g) => vivo && setGeneros(g))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  const nomes = a.generos.map((id) => generos.find((g) => g.id === id)?.nome ?? '').filter(Boolean);
  const soColecoes = a.soColecoes && a.colecoes.length > 0;
  const itens: [string, string][] = [
    ['Meta', `${a.meta} ${a.meta === 1 ? 'ponto' : 'pontos'}`],
    ['Acerto', a.acertoPorColetanea ? 'qualquer filme da coletânea' : 'só o filme exato'],
    ['Tentativas', a.tentativas === 1 ? 'uma chance por rodada' : `${a.tentativas} por jogador`],
    ['Tempo', `${a.tempo} s por rodada`],
  ];
  if (a.colecoes.length) itens.push(['Coletâneas', lista(a.colecoes.map((c) => c.nome))]);
  if (!soColecoes) {
    itens.push(
      ['Gêneros', nomes.length ? lista(nomes.map((n) => n.toLowerCase())) : 'todos'],
      ['Anos', `${a.anoMin} a ${a.anoMax}`],
      ['Nota mínima', a.notaMin.toFixed(1).replace('.', ',')],
    );
  }

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y border-penumbra py-5">
      {itens.map(([termo, valor]) => (
        <div key={termo} className="contents">
          <dt className="text-sussurro">{termo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
