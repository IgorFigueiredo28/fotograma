import type { SceneRef } from '../../cena';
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
  /** O anfitrião é o projecionista da rodada. */
  aoFilme(rodada: number, filme: Movie): void;
  aoPreparar(ativo: boolean): void;
  aoAviso(texto: string): void;
}

interface Guardado {
  estado: EstadoSala;
  segredo: Movie | null;
  pool: MovieLite[];
  usados: number[];
}

/** Folga para os vídeos carregarem antes de o tempo da rodada contar. */
const FOLGA_MS = 2000;
/** Quanto o resultado fica na tela antes de a próxima rodada começar sozinha. */
const PAUSA_MS = 10000;

const chaveDe = (codigo: string) => `fotograma:sala:${codigo}`;

/** Marca nesta aba que ela criou a sala. */
export function marcarComoHost(codigo: string, id: string): void {
  gravar(`fotograma:host:${codigo}`, id, sessionStorage);
}

export function souHostDe(codigo: string, id: string): boolean {
  return ler<string>(`fotograma:host:${codigo}`, '', sessionStorage) === id;
}

/**
 * A autoridade da sala. Roda no navegador de quem criou: guarda o filme
 * secreto, valida palpites, conta pontos e publica o estado para todos.
 * (Entre amigos basta; não há proteção contra quem inspeciona a rede.)
 */
export class Anfitriao {
  estado: EstadoSala;
  private segredo: Movie | null = null;
  private pool: MovieLite[] = [];
  private usados = new Set<number>();
  private relogio: ReturnType<typeof setTimeout> | undefined;
  private pausa: ReturnType<typeof setTimeout> | undefined;
  private sorteio = 0;

  constructor(
    codigo: string,
    private eu: Perfil,
    private saida: Saidas,
  ) {
    // Recarregar a aba do anfitrião não derruba a sala.
    const salvo = ler<Guardado | null>(chaveDe(codigo), null, sessionStorage);
    if (salvo && salvo.estado.host === eu.id) {
      this.estado = salvo.estado;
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
    const { fase, rodada } = this.estado;
    this.publicar(this.estado);
    if (fase === 'cena') this.armarRelogio();
    if (fase === 'resultado') this.pausa = setTimeout(() => void this.avancar(), PAUSA_MS);
    if (fase === 'escolha' && rodada && this.segredo) this.entregarFilme(rodada);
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

  private entregarFilme(rodada: Rodada): void {
    if (!this.segredo) return;
    if (rodada.projecionista === this.eu.id) this.saida.aoFilme(rodada.n, this.segredo);
    else {
      this.saida.enviar({
        tipo: 'filme',
        para: rodada.projecionista,
        rodada: rodada.n,
        filme: this.segredo,
      });
    }
  }

  receber(msg: Msg): void {
    switch (msg.tipo) {
      case 'entrar':
        return this.entrar(msg.jogador);
      case 'sair':
        return this.sair(msg.id);
      case 'liberar':
        return this.liberar(msg.de, msg.t, msg.ref);
      case 'palpite':
        return this.palpite(msg.de, msg.filme);
      case 'indisponivel':
        if (this.estado.fase === 'escolha' && this.estado.rodada?.projecionista === msg.de) {
          this.saida.aoAviso('Vídeo indisponível. Sorteamos outro filme.');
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
    // Projecionista que recarregou a página recebe o filme de novo.
    if (e.fase === 'escolha' && e.rodada?.projecionista === j.id) this.entregarFilme(e.rodada);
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
    if (e.fase === 'escolha' && e.rodada?.projecionista === id) void this.novaRodada();
    else if (e.fase === 'cena') this.conferirEsgotados();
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
      if (this.pool.length < 3) {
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

  /** Passa a vez ao próximo projecionista (rodízio) e sorteia o filme dele. */
  private async novaRodada(mesmoProjecionista = false): Promise<void> {
    clearTimeout(this.relogio);
    clearTimeout(this.pausa);
    const minha = ++this.sorteio;
    const anterior = this.estado.rodada;

    let filme: Movie;
    try {
      filme = await this.sortear();
    } catch {
      if (minha !== this.sorteio) return;
      this.saida.aoAviso('Acabaram os filmes com vídeo disponível. Ajuste os filtros.');
      this.publicar({ ...this.estado, fase: 'sala', rodada: null });
      return;
    }
    if (minha !== this.sorteio) return;

    const e = this.estado;
    const fila = e.jogadores;
    let projecionista = anterior?.projecionista ?? '';
    const aindaOnline = fila.some((j) => j.id === projecionista && j.online);
    if (!mesmoProjecionista || !aindaOnline) {
      const i = fila.findIndex((j) => j.id === projecionista);
      for (let k = 1; k <= fila.length; k++) {
        const candidato = fila[(i + k + fila.length) % fila.length];
        if (candidato.online) {
          projecionista = candidato.id;
          break;
        }
      }
    }

    this.segredo = filme;
    const rodada: Rodada = {
      n: mesmoProjecionista && anterior ? anterior.n : (anterior?.n ?? 0) + 1,
      projecionista,
      cena: null,
      usadas: {},
      palpites: [],
      resultado: null,
    };
    this.publicar({ ...e, fase: 'escolha', rodada });
    this.entregarFilme(rodada);
  }

  private armarRelogio(): void {
    clearTimeout(this.relogio);
    this.relogio = setTimeout(
      () => this.concluir(null, 'tempo'),
      this.estado.ajustes.tempo * 1000 + FOLGA_MS,
    );
  }

  private liberar(de: string, t: number, ref: SceneRef): void {
    const e = this.estado;
    if (e.fase !== 'escolha' || !e.rodada || e.rodada.projecionista !== de) return;
    this.publicar({ ...e, fase: 'cena', rodada: { ...e.rodada, cena: { ref, t } } });
    this.armarRelogio();
  }

  private palpite(de: string, filme: MovieLite): void {
    const e = this.estado;
    const r = e.rodada;
    if (e.fase !== 'cena' || !r || !this.segredo || de === r.projecionista) return;
    if (!e.jogadores.some((j) => j.id === de)) return;
    const usadas = r.usadas[de] ?? 0;
    if (usadas >= e.ajustes.tentativas) return;

    const certo = filme.id === this.segredo.id;
    const rodada: Rodada = {
      ...r,
      usadas: { ...r.usadas, [de]: usadas + 1 },
      palpites: [
        ...r.palpites,
        { jogador: de, titlePt: filme.titlePt, titleEn: filme.titleEn, certo },
      ],
    };
    this.estado = { ...e, rodada };
    // O primeiro acerto encerra a rodada.
    if (certo) this.concluir(de, 'acerto');
    else if (!this.conferirEsgotados()) this.publicar(this.estado);
  }

  /** Se ninguém mais pode palpitar, a rodada termina sem acerto. */
  private conferirEsgotados(): boolean {
    const e = this.estado;
    const r = e.rodada;
    if (e.fase !== 'cena' || !r) return false;
    const palpitadores = e.jogadores.filter((j) => j.online && j.id !== r.projecionista);
    const esgotados = palpitadores.every((j) => (r.usadas[j.id] ?? 0) >= e.ajustes.tentativas);
    if (esgotados) this.concluir(null, 'tentativas');
    return esgotados;
  }

  private concluir(vencedor: string | null, motivo: Resultado['motivo']): void {
    clearTimeout(this.relogio);
    const e = this.estado;
    const r = e.rodada;
    if (e.fase !== 'cena' || !r || !this.segredo) return;
    // Sem acerto, o ponto vai para o projecionista.
    const pontoPara = vencedor ?? r.projecionista;
    this.publicar({
      ...e,
      fase: 'resultado',
      jogadores: e.jogadores.map((j) => (j.id === pontoPara ? { ...j, pontos: j.pontos + 1 } : j)),
      rodada: { ...r, resultado: { vencedor, pontoPara, motivo, filme: this.segredo } },
    });
    this.pausa = setTimeout(() => void this.avancar(), PAUSA_MS);
  }

  async avancar(): Promise<void> {
    clearTimeout(this.pausa);
    const e = this.estado;
    if (e.fase !== 'resultado') return;
    if (e.jogadores.some((j) => j.pontos >= e.ajustes.meta)) {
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
