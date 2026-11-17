import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { obterCatalogo } from '../lib/catalogo';
import type { MovieLite } from '../lib/tipos';
import { LegendaDupla } from './LegendaDupla';

interface Props {
  aoPalpitar(filme: MovieLite): void;
  desativado?: boolean;
  /** Texto do campo quando desativado: diz o que falta fazer. */
  motivo?: string;
  /** Linha acima do campo (tentativas restantes, por exemplo). */
  apoio?: string;
}

/** Sobe o rodapé fixo junto com o teclado virtual (iOS não redimensiona a página). */
function useTeclado() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const ajustar = () => {
      // Com zoom de pinça a conta não vale: aí o rodapé fica onde está.
      const semZoom = Math.abs(vv.scale - 1) < 0.01;
      const coberto = semZoom ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--teclado', `${coberto}px`);
    };
    ajustar();
    vv.addEventListener('resize', ajustar);
    vv.addEventListener('scroll', ajustar);
    return () => {
      vv.removeEventListener('resize', ajustar);
      vv.removeEventListener('scroll', ajustar);
      document.documentElement.style.removeProperty('--teclado');
    };
  }, []);
}

/**
 * Campo de palpite com autocomplete (padrão ARIA combobox + listbox).
 * A lista abre para cima e a melhor sugestão fica colada no campo, perto do
 * polegar. Só vale palpite escolhido da lista.
 */
export function Palpite({ aoPalpitar, desativado = false, motivo, apoio }: Props) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [opcoes, setOpcoes] = useState<MovieLite[]>([]);
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const [escolhido, setEscolhido] = useState<MovieLite | null>(null);
  const [erro, setErro] = useState('');
  const [semResultado, setSemResultado] = useState(false);
  useTeclado();

  // Busca a partir de 2 letras, com 150 ms de espera.
  useEffect(() => {
    const q = texto.trim();
    setSemResultado(false);
    if (escolhido || q.length < 2) {
      setOpcoes([]);
      setAberta(false);
      return;
    }
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const cat = await obterCatalogo();
        const achados = await cat.buscar(q, controle.signal);
        if (controle.signal.aborted) return;
        setOpcoes(achados);
        setAtiva(0);
        setAberta(true);
        setSemResultado(achados.length === 0);
      } catch {
        // busca cancelada ou sem rede: mantém a lista anterior
      }
    }, 150);
    return () => {
      clearTimeout(espera);
      controle.abort();
    };
  }, [texto, escolhido]);

  useEffect(() => {
    if (aberta) document.getElementById(`${id}-o${ativa}`)?.scrollIntoView({ block: 'nearest' });
  }, [ativa, aberta, id]);

  function escolher(filme: MovieLite) {
    setEscolhido(filme);
    setTexto(filme.titlePt);
    setAberta(false);
    setErro('');
    campo.current?.focus();
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (desativado) return;
    if (!escolhido) {
      setErro('Esse título não está na lista. Escolha uma opção.');
      if (opcoes.length) setAberta(true);
      campo.current?.focus();
      return;
    }
    aoPalpitar(escolhido);
    setEscolhido(null);
    setTexto('');
    setErro('');
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      if (aberta) {
        e.preventDefault();
        setAberta(false);
      } else if (texto) {
        setTexto('');
        setEscolhido(null);
      }
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!opcoes.length) return;
      e.preventDefault();
      if (!aberta) return setAberta(true);
      // A lista cresce para cima: seta para cima vai para a sugestão seguinte.
      const passo = e.key === 'ArrowUp' ? 1 : -1;
      setAtiva((a) => Math.min(opcoes.length - 1, Math.max(0, a + passo)));
      return;
    }
    if (e.key === 'Enter' && aberta && opcoes[ativa]) {
      e.preventDefault();
      escolher(opcoes[ativa]);
    }
  }

  const listaId = `${id}-lista`;
  const mostrarLista = aberta && (opcoes.length > 0 || semResultado);

  return (
    <form
      onSubmit={enviar}
      noValidate
      className="fixed inset-x-0 bottom-[var(--teclado,0px)] z-30 border-t border-penumbra bg-sala px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0"
    >
      {(erro || apoio) && (
        <p
          id={`${id}-nota`}
          role={erro ? 'alert' : undefined}
          className={`mb-2 text-xs ${erro ? 'text-erro' : 'text-sussurro'}`}
        >
          {erro || apoio}
        </p>
      )}
      <div className="relative flex gap-2">
        {/* A lista ocupa a largura toda da linha, por cima do botão. */}
        {mostrarLista && (
          <ul
            id={listaId}
            role="listbox"
            aria-label="Sugestões de filme"
            className="absolute inset-x-0 bottom-full z-40 mb-2 flex max-h-[min(50dvh,22rem)] flex-col-reverse overflow-y-auto rounded-controle bg-penumbra py-1"
          >
            {opcoes.map((f, i) => (
              <li
                key={f.id}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={i === ativa}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setAtiva(i)}
                onClick={() => escolher(f)}
                className={`flex min-h-12 shrink-0 items-center justify-between gap-4 px-4 py-2 ${
                  i === ativa ? 'bg-sala/70' : ''
                }`}
              >
                <LegendaDupla pt={f.titlePt} en={f.titleEn} className="min-w-0 leading-snug" />
                {f.year && <span className="cifra shrink-0 text-sussurro">{f.year}</span>}
              </li>
            ))}
            {semResultado && (
              <li role="presentation" className="shrink-0 px-4 py-3 text-sussurro">
                Nenhum filme com esse título. Tente outro nome.
              </li>
            )}
          </ul>
        )}
        <div className="relative min-w-0 flex-1">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sussurro"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="9" cy="9" r="6" />
            <path d="m14 14 4 4" />
          </svg>
          <input
            ref={campo}
            role="combobox"
            aria-label="Seu palpite"
            aria-expanded={mostrarLista}
            aria-controls={listaId}
            aria-autocomplete="list"
            aria-activedescendant={aberta && opcoes.length ? `${id}-o${ativa}` : undefined}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro || apoio ? `${id}-nota` : undefined}
            className="campo pl-11"
            placeholder={
              desativado ? (motivo ?? 'Aguarde') : 'Buscar filme em português ou inglês'
            }
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            disabled={desativado}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setEscolhido(null);
              setErro('');
            }}
            onKeyDown={aoTeclar}
            onBlur={() => setAberta(false)}
            onFocus={() => {
              if (opcoes.length && !escolhido) setAberta(true);
            }}
          />
        </div>
        <button type="submit" className="botao botao-primario" disabled={desativado}>
          Palpitar
        </button>
      </div>
    </form>
  );
}
