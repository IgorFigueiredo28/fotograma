import { gravar, ler, type Perfil } from '../../lib/armazenamento';
import { obterCatalogo } from '../../lib/catalogo';
import { embaralhar } from '../../lib/sorteio';
import type { Movie, MovieLite } from '../../lib/tipos';
import {
  AJUSTES_PADRAO,
  MAX_JOGADORES,
  type Ajustes,
  type EstadoSala,
  type Msg,
  type Rodada,
  type Resultado,
} from './tipos';

interface Saidas {
  enviar(msg: Msg): void;
  aoEstado(estado: EstadoSala): void;
  aoPreparar(ativo: boolean): void;
  aoAviso(texto: string): void;
}

interface Guardado {
  estado: EstadoSala;
  segredo: Movie | null;
  pool: MovieLite[];
  usados: number[];
}

/** Folga para a imagem carregar antes de o tempo da rodada contar. */
const FOLGA_MS = 2000;
/** Quanto o resultado fica na tela antes de a próxima rodada começar sozinha. */
export const PAUSA_MS = 5000;

const chaveDe = (codigo: string) => `fotograma:sala:${codigo}`;

/** Marca nesta aba que ela criou a sala. */
export function marcarComoHost(codigo: string, id: string): void {
  gravar(`fotograma:host:${codigo}`, id, sessionStorage);
}

export function souHostDe(codigo: string, id: string): boolean {
  return ler<string>(`fotograma:host:${codigo}`, '', sessionStorage) === id;
}

/**
 * A autoridade da sala. Roda no navegador de quem criou: guarda qual é o
 * filme, valida palpites, conta pontos e publica o estado para todos.
 * (Entre amigos basta; não há proteção contra quem inspeciona a rede.)
 *
 * A cada rodada um jogador escolhe o momento, sem saber o filme, e todos
 * palpitam ao mesmo tempo, inclusive ele. Cada um que acerta marca 1 ponto.
 * A rodada acaba quando todos já jogaram ou quando o tempo termina.
 */
export class Anfitriao {
  estado: EstadoSala;
  private segredo: Movie | null = null;
  private pool: MovieLite[] = [];
  private usados = new Set<number>();
  private relogio: ReturnType<typeof setTimeout> | undefined;
  private pausa: ReturnType<typeof setTimeout> | undefined;
  private sorteio = 0;
  /** Palpites são julgados um por vez, na ordem em que chegam. */
  private fila: Promise<void> = Promise.resolve();

  constructor(
    codigo: string,
    private eu: Perfil,
    private saida: Saidas,
  ) {
    // Recarregar a aba do anfitrião não derruba a sala.
    const salvo = ler<Guardado | null>(chaveDe(codigo), null, sessionStorage);
    const rodadaSalva = salvo?.estado.rodada;
    const compativel =
      !rodadaSalva ||
      ('ref' in rodadaSalva && (!rodadaSalva.resultado || 'acertos' in rodadaSalva.resultado));
    if (salvo && compativel && salvo.estado.host === eu.id) {
      this.estado = { ...salvo.estado, ajustes: { ...AJUSTES_PADRAO, ...salvo.estado.ajustes } };
      this.segredo = salvo.segredo;
      this.pool = salvo.pool;
      this.usados = new Set(salvo.usados);
    } else {
      this.estado = {
        codigo,
        host: eu.id,
        fase: 'sala',
        ajustes: AJUSTES_PADRAO,
        jogadores: [{ id: eu.id, nome: eu.nome, cor: 0, pontos: 0, online: true }],
        rodada: null,
      };
    }
  }

  /** Chamado quando o canal conecta. Retoma relógios se a sala foi restaurada. */
  iniciar(): void {
    const { fase } = this.estado;
    this.publicar(this.estado);
    if (fase === 'cena') this.armarRelogio();
    if (fase === 'resultado') this.pausa = setTimeout(() => void this.avancar(), PAUSA_MS);
  }

  destruir(): void {
    clearTimeout(this.relogio);
    clearTimeout(this.pausa);
    this.sorteio++;
  }

  private publicar(estado: EstadoSala): void {
    this.estado = estado;
    this.saida.aoEstado(estado);
    this.saida.enviar({ tipo: 'estado', estado });
    const guardado: Guardado = {
      estado,
      segredo: this.segredo,
      pool: this.pool,
      usados: [...this.usados],
    };
    gravar(chaveDe(estado.codigo), guardado, sessionStorage);
  }

  receber(msg: Msg): void {
    switch (msg.tipo) {
      case 'entrar':
        return this.entrar(msg.jogador);
      case 'sair':
        return this.sair(msg.id);
      case 'liberar':
        return this.liberar(msg.de, msg.t);
      case 'palpite': {
        const { de, filme } = msg;
        const rodada = this.estado.rodada?.n ?? 0;
        this.fila = this.fila.then(() => this.julgar(de, filme, rodada)).catch(() => undefined);
        return;
      }
      case 'indisponivel':
        if (this.estado.fase === 'escolha' && this.estado.rodada?.projecionista === msg.de) {
          this.saida.aoAviso('Imagem indisponível. Sorteamos outro filme.');
          void this.novaRodada(true);
        }
        return;
    }
  }

  private entrar(j: { id: string; nome: string }): void {
    const e = this.estado;
    const nome = j.nome.trim().slice(0, 16) || 'Jogador';
    let jogadores = e.jogadores;
    if (jogadores.some((x) => x.id === j.id)) {
      jogadores = jogadores.map((x) => (x.id === j.id ? { ...x, nome, online: true } : x));
    } else {
      if (jogadores.length >= MAX_JOGADORES) {
        this.saida.enviar({
          tipo: 'recusa',
          para: j.id,
          motivo: 'Sala cheia. O limite é de 8 jogadores.',
        });
        return;
      }
      // Ordem que afasta os matizes: os primeiros jogadores ficam bem distintos.
      const livre = [0, 4, 2, 6, 1, 5, 3, 7].find((c) => !jogadores.some((x) => x.cor === c)) ?? 0;
      jogadores = [...jogadores, { id: j.id, nome, cor: livre, pontos: 0, online: true }];
    }
    this.publicar({ ...e, jogadores });
  }

  sair(id: string): void {
    const e = this.estado;
    if (id === this.eu.id || !e.jogadores.some((j) => j.id === id)) return;
    if (e.fase === 'sala') {
      this.publicar({ ...e, jogadores: e.jogadores.filter((j) => j.id !== id) });
      return;
    }
    this.publicar({
      ...e,
      jogadores: e.jogadores.map((j) => (j.id === id ? { ...j, online: false } : j)),
    });
    // Quem escolhia o momento saiu: a vez passa adiante.
    if (e.fase === 'escolha' && e.rodada?.projecionista === id) void this.novaRodada();
    else if (e.fase === 'cena') this.conferirFim();
  }

  ajustar(parcial: Partial<Ajustes>): void {
    if (this.estado.fase !== 'sala') return;
    this.publicar({ ...this.estado, ajustes: { ...this.estado.ajustes, ...parcial } });
  }

  /** Monta o conjunto de filmes a partir dos ajustes. */
  private async montarPool(a: Ajustes): Promise<MovieLite[]> {
    const cat = await obterCatalogo();
    const porId = new Map<number, MovieLite>();
    const juntar = (filmes: MovieLite[]) => filmes.forEach((f) => porId.set(f.id, f));

    for (const c of a.colecoes) juntar(await cat.colecao(c.id));

    if (!(a.soColecoes && a.colecoes.length)) {
      const filtros = {
        generos: a.generos,
        anoMin: a.anoMin,
        anoMax: a.anoMax,
        notaMin: a.notaMin,
        votosMin: 300,
      };
      const primeira = await cat.descobrir(filtros, 1);
      juntar(primeira.filmes);
      // Mais três páginas ao acaso entre as 15 primeiras, para variar as partidas.
      const outras = Array.from(
        { length: Math.min(primeira.totalPaginas, 15) - 1 },
        (_, i) => i + 2,
      );
      for (const pagina of embaralhar(outras).slice(0, 3)) {
        juntar((await cat.descobrir(filtros, pagina)).filmes);
      }
    }
    return [...porId.values()];
  }

  async comecar(): Promise<void> {
    const e = this.estado;
    if (e.fase !== 'sala') return;
    if (e.jogadores.filter((j) => j.online).length < 2) return;
    this.saida.aoPreparar(true);
    try {
      this.pool = await this.montarPool(e.ajustes);
      if (this.pool.length < 2) {
        this.saida.aoAviso('Esses filtros trazem filmes de menos. Amplie os anos, a nota ou os gêneros.');
        return;
      }
      this.usados.clear();
      this.estado = {
        ...this.estado,
        jogadores: this.estado.jogadores.map((j) => ({ ...j, pontos: 0 })),
        rodada: null,
      };
      await this.novaRodada();
    } catch {
      this.saida.aoAviso('Não deu para montar a lista de filmes. Confira a conexão e tente de novo.');
    } finally {
      this.saida.aoPreparar(false);
    }
  }

  private async sortear(): Promise<Movie> {
    const cat = await obterCatalogo();
    for (let i = 0; i < 15; i++) {
      let livres = this.pool.filter((f) => !this.usados.has(f.id));
      if (!livres.length) {
        this.usados.clear();
        livres = this.pool;
      }
      if (!livres.length) break;
      const candidato = livres[Math.floor(Math.random() * livres.length)];
      this.usados.add(candidato.id);
      try {
        const filme = await cat.filme(candidato.id);
        if (filme.cena) return filme;
      } catch {
        // tenta o próximo
      }
    }
    throw new Error('Nenhum filme com cena disponível.');
  }

  /** Sorteia o filme e passa a vez de escolher o momento ao próximo jogador (rodízio). */
  private async novaRodada(mesmoJogador = false): Promise<void> {
    clearTimeout(this.relogio);
    clearTimeout(this.pausa);
    const minha = ++this.sorteio;
    const anterior = this.estado.rodada;

    let filme: Movie;
    try {
      filme = await this.sortear();
    } catch {
      if (minha !== this.sorteio) return;
      this.saida.aoAviso('Acabaram os filmes com imagem disponível. Ajuste os filtros.');
      this.publicar({ ...this.estado, fase: 'sala', rodada: null });
      return;
    }
    if (minha !== this.sorteio || !filme.cena) return;

    const e = this.estado;
    const fila = e.jogadores;
    let escolhe = anterior?.projecionista ?? '';
    const aindaOnline = fila.some((j) => j.id === escolhe && j.online);
    if (!mesmoJogador || !aindaOnline) {
      const i = fila.findIndex((j) => j.id === escolhe);
      for (let k = 1; k <= fila.length; k++) {
        const candidato = fila[(i + k + fila.length) % fila.length];
        if (candidato.online) {
          escolhe = candidato.id;
          break;
        }
      }
    }

    this.segredo = filme;
    const rodada: Rodada = {
      n: mesmoJogador && anterior ? anterior.n : (anterior?.n ?? 0) + 1,
      projecionista: escolhe,
      ref: filme.cena,
      t: null,
      usadas: {},
      palpites: [],
      resultado: null,
    };
    this.publicar({ ...e, fase: 'escolha', rodada });
  }

  private armarRelogio(): void {
    clearTimeout(this.relogio);
    this.relogio = setTimeout(
      () => this.concluir('tempo'),
      this.estado.ajustes.tempo * 1000 + FOLGA_MS,
    );
  }

  /** O jogador da vez confirmou o momento: o quadro aparece para todos. */
  private liberar(de: string, t: number): void {
    const e = this.estado;
    if (e.fase !== 'escolha' || !e.rodada || e.rodada.projecionista !== de) return;
    if (!Number.isFinite(t) || t < 0) return;
    this.publicar({ ...e, fase: 'cena', rodada: { ...e.rodada, t: Math.floor(t) } });
    this.armarRelogio();
  }

  /** Com a regra ligada, vale qualquer filme da mesma coletânea do sorteado. */
  private async mesmaColetanea(palpite: MovieLite): Promise<boolean> {
    const alvo = this.segredo?.colecao;
    if (!alvo || !this.estado.ajustes.acertoPorColetanea) return false;
    try {
      const cat = await obterCatalogo();
      const completo = await cat.filme(palpite.id);
      return completo.colecao?.id === alvo.id;
    } catch {
      return false;
    }
  }

  /** Já acertou ou gastou as chances: não palpita mais nesta rodada. */
  private terminou(rodada: Rodada, id: string): boolean {
    const acertou = rodada.palpites.some((p) => p.jogador === id && p.certo);
    return acertou || (rodada.usadas[id] ?? 0) >= this.estado.ajustes.tentativas;
  }

  private async julgar(de: string, palpite: MovieLite, rodadaDoPalpite: number): Promise<void> {
    const valido = () => {
      const e = this.estado;
      return (
        e.fase === 'cena' &&
        e.rodada?.n === rodadaDoPalpite &&
        Boolean(this.segredo) &&
        e.jogadores.some((j) => j.id === de) &&
        !this.terminou(e.rodada, de)
      );
    };
    if (!valido() || !this.segredo) return;

    const exato = palpite.id === this.segredo.id;
    const porColetanea = !exato && (await this.mesmaColetanea(palpite));
    // A consulta à coletânea é assíncrona: a rodada pode ter acabado nesse meio-tempo.
    if (!valido()) return;

    const e = this.estado;
    const r = e.rodada!;
    const certo = exato || porColetanea;
    const rodada: Rodada = {
      ...r,
      usadas: { ...r.usadas, [de]: (r.usadas[de] ?? 0) + 1 },
      palpites: [
        ...r.palpites,
        {
          jogador: de,
          // A rodada continua para os outros: palpite certo não publica o título.
          titlePt: certo ? '' : palpite.titlePt,
          titleEn: certo ? '' : palpite.titleEn,
          certo,
          porColetanea,
        },
      ],
    };
    // Cada um que acerta marca 1 ponto, na hora.
    this.estado = {
      ...e,
      rodada,
      jogadores: certo
        ? e.jogadores.map((j) => (j.id === de ? { ...j, pontos: j.pontos + 1 } : j))
        : e.jogadores,
    };
    if (!this.conferirFim()) this.publicar(this.estado);
  }

  /** Quando todos já jogaram, a rodada termina sem esperar o relógio. */
  private conferirFim(): boolean {
    const e = this.estado;
    const r = e.rodada;
    if (e.fase !== 'cena' || !r) return false;
    const todos = e.jogadores.filter((j) => j.online).every((j) => this.terminou(r, j.id));
    if (todos) this.concluir('todos');
    return todos;
  }

  private concluir(motivo: Resultado['motivo']): void {
    clearTimeout(this.relogio);
    const e = this.estado;
    const r = e.rodada;
    if (e.fase !== 'cena' || !r || !this.segredo) return;
    const acertos = r.palpites.filter((p) => p.certo).map((p) => p.jogador);
    this.publicar({
      ...e,
      fase: 'resultado',
      rodada: { ...r, resultado: { acertos, motivo, filme: this.segredo } },
    });
    // O anfitrião pode adiantar; senão a próxima rodada vem sozinha.
    this.pausa = setTimeout(() => void this.avancar(), PAUSA_MS);
  }

  async avancar(): Promise<void> {
    clearTimeout(this.pausa);
    const e = this.estado;
    if (e.fase !== 'resultado') return;
    // Vence quem tiver mais pontos quando alguém alcança a meta. Como mais de
    // um jogador pontua por rodada, empate na liderança pede outra rodada.
    const maior = Math.max(...e.jogadores.map((j) => j.pontos));
    const lideres = e.jogadores.filter((j) => j.pontos === maior).length;
    if (maior >= e.ajustes.meta && lideres === 1) {
      this.publicar({ ...e, fase: 'podio' });
      return;
    }
    await this.novaRodada();
  }

  jogarDeNovo(): void {
    if (this.estado.fase !== 'podio') return;
    this.publicar({
      ...this.estado,
      fase: 'sala',
      rodada: null,
      jogadores: this.estado.jogadores
        .filter((j) => j.online)
        .map((j) => ({ ...j, pontos: 0 })),
    });
  }

  encerrar(): void {
    this.saida.enviar({ tipo: 'fim' });
    try {
      sessionStorage.removeItem(chaveDe(this.estado.codigo));
    } catch {
      // nada a limpar
    }
  }
}
