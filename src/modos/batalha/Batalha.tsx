import { useState, type FormEvent } from 'react';
import { Pagina } from '../../componentes/Pagina';
import { gravar, gravarNome, ler, lerPerfil } from '../../lib/armazenamento';
import { ir } from '../../lib/rota';
import { marcarComoHost, souHostDe } from './anfitriao';
import { SalaDeBatalha } from './Sala';
import { temSupabase } from './transporte';

/** Letras do código da sala, sem as que se confundem (I, O). */
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function novoCodigo(): string {
  const sorte = crypto.getRandomValues(new Uint32Array(5));
  return Array.from(sorte, (n) => LETRAS[n % LETRAS.length]).join('');
}

/** Porta de entrada da Batalha: nome, criar sala ou entrar com código. */
export function Batalha({ codigo }: { codigo?: string }) {
  const [perfil, setPerfil] = useState(lerPerfil);
  const [nome, setNome] = useState(perfil.nome);
  const [entrada, setEntrada] = useState('');
  const [erro, setErro] = useState('');
  // Recarregar a página dentro de uma sala volta direto para ela.
  const [dentro, setDentroBruto] = useState(
    () => Boolean(codigo) && perfil.nome !== '' && ler('fotograma:dentro', '', sessionStorage) === codigo,
  );
  const setDentro = (sim: boolean, sala = codigo) => {
    gravar('fotograma:dentro', sim ? (sala ?? '') : '', sessionStorage);
    setDentroBruto(sim);
  };

  const nomeLimpo = nome.trim().slice(0, 16);

  function confirmarNome(): boolean {
    if (nomeLimpo.length < 2) {
      setErro('Digite um nome com pelo menos 2 letras.');
      return false;
    }
    gravarNome(nomeLimpo);
    setPerfil((p) => ({ ...p, nome: nomeLimpo }));
    setErro('');
    return true;
  }

  function criar() {
    if (!confirmarNome()) return;
    const novo = novoCodigo();
    marcarComoHost(novo, perfil.id);
    setDentro(true, novo);
    ir(`/batalha/${novo}`);
  }

  function entrar(e: FormEvent) {
    e.preventDefault();
    if (!confirmarNome()) return;
    const alvo = codigo ?? entrada;
    if (alvo.length !== 5) {
      setErro('O código da sala tem 5 letras.');
      return;
    }
    setDentro(true, alvo);
    if (!codigo) ir(`/batalha/${alvo}`);
  }

  if (codigo && dentro && perfil.nome) {
    return (
      <SalaDeBatalha
        key={codigo}
        codigo={codigo}
        perfil={perfil}
        souHost={souHostDe(codigo, perfil.id)}
        aoSair={() => {
          setDentro(false);
          ir('/batalha');
        }}
      />
    );
  }

  return (
    <Pagina modo="batalha">
      <section className="max-w-[62ch] pt-6 sm:pt-12">
        <h1 className="titulo display">{codigo ? `Sala ${codigo}` : 'Batalha'}</h1>
        <p className="mt-4 text-lg text-sussurro">
          De 2 a 8 jogadores. A cada rodada, um jogador escolhe o momento e todos palpitam ao mesmo
          tempo. Quem acerta marca ponto; vence quem acertar mais.
        </p>

        <form onSubmit={entrar} noValidate className="mt-10">
          <label htmlFor="nome" className="mb-2 block font-semibold">
            Seu nome
          </label>
          <input
            id="nome"
            className="campo block sm:max-w-xs"
            value={nome}
            maxLength={16}
            autoComplete="nickname"
            placeholder="Como os outros vão ver você"
            aria-invalid={Boolean(erro) && nomeLimpo.length < 2}
            aria-describedby={erro ? 'erro-entrada' : undefined}
            onChange={(e) => setNome(e.target.value)}
          />

          {codigo ? (
            <button type="submit" className="botao botao-primario mt-6 w-full sm:w-auto">
              Entrar
            </button>
          ) : (
            <>
              <button
                type="button"
                className="botao botao-primario mt-6 w-full sm:w-auto"
                onClick={criar}
              >
                Criar sala
              </button>
              <div className="mt-10 border-t border-penumbra pt-8">
                <label htmlFor="codigo" className="mb-2 block font-semibold">
                  Tem um código?
                </label>
                <div className="flex gap-2">
                  <input
                    id="codigo"
                    className="campo cifra w-40 text-lg tracking-[0.2em]"
                    value={entrada}
                    maxLength={5}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="5 letras"
                    onChange={(e) =>
                      setEntrada(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5))
                    }
                  />
                  <button type="submit" className="botao">
                    Entrar
                  </button>
                </div>
              </div>
            </>
          )}
          {erro && (
            <p id="erro-entrada" role="alert" className="mt-3 text-xs text-erro">
              {erro}
            </p>
          )}
        </form>

        {!temSupabase && (
          <p className="mt-10 text-xs text-sussurro">
            Sem Supabase configurado, a sala funciona só entre abas deste navegador. Configure a
            URL e a chave pública do Supabase no servidor para jogar pela internet.
          </p>
        )}
      </section>
    </Pagina>
  );
}
