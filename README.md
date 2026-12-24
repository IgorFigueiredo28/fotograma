# Fotograma

Escolha um momento do filme na tira de película, veja um quadro e adivinhe o título.
Três modos: Diário, Treino e Batalha (2 a 8 jogadores).

## Rodar

```bash
npm install
npm run dev
```

Sem nenhuma chave o jogo roda com mocks: 32 filmes, cenas simuladas com pistas em texto e
Batalha entre abas do mesmo navegador. Para o jogo completo, copie `.env.example` para `.env`:

| Variável | Onde vale | Para quê |
| --- | --- | --- |
| `TMDB_API_KEY` | só no servidor | filmes, títulos pt-BR e en-US, quadros dos filmes |
| `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou `supabase_url` e `supabase`) | cliente, lidas no build | Batalha pela internet (Realtime) |
| `VITE_USAR_MOCKS=1` | cliente | força os mocks |
| `VITE_CENA=trailer` | cliente | usa o trailer do YouTube (4 s) em vez de quadros |

A chave do TMDB nunca chega ao navegador: o cliente só fala com `/api/tmdb`, que em
desenvolvimento é um middleware do Vite e em produção é a função serverless `api/tmdb.ts`
(formato Vercel). No Supabase basta um projeto com Realtime ligado; não há tabelas.

## De onde vem a cena

Cada filme usa as fotos sem texto que o TMDB guarda dele (até 24). A duração do filme é
dividida em partes iguais, uma por foto, e o momento escolhido na película decide qual aparece.
O TMDB não informa o minuto de cada foto, então a posição é fixa por filme, igual para todos os
jogadores, mas não é o minuto real da cena. Filmes com menos de 3 fotos ficam fora do sorteio.

## Estrutura

```
api/tmdb.ts            função serverless (produção)
server/tmdb.ts         o proxy em si: operações fechadas, pt-BR e en-US juntos
src/
  cena/                SceneProvider (interface), quadros, YouTube, cena simulada, useCena
  componentes/         Palco, Pelicula, Timecode, Placar, Palpite, Creditos, Leader
  lib/                 catálogo (TMDB ou mock), sorteio com semente, armazenamento, rota
  modos/               Diario, Treino, RodadaSolo
  modos/batalha/       anfitriao (regras), transporte (Supabase ou BroadcastChannel), telas
  index.css            tokens em CSS variables e estilos da tira, do palco e do placar
```

Para outra fonte de cenas, implemente `SceneProvider` e registre em `src/cena/provedores.ts`.

## Regras, em resumo

- Cada acerto vale 1 ponto. A meta é 3, 5, 7, 10 ou um valor livre de 1 a 20.
- Diário: um filme por dia (semente pela data local), 3 chances, cada uma com um quadro novo.
  Chance 2 mostra gênero e década; chance 3, ano e direção. Os acertos diários somam rumo à
  meta. Sequência e histórico ficam no `localStorage`.
- Treino: rodadas livres até a meta, com o tempo total.
- Batalha: a cada rodada um jogador (em rodízio) escolhe o momento sem saber o filme, o quadro
  aparece para todos e todos palpitam ao mesmo tempo, inclusive quem escolheu. Cada um que
  acerta marca 1 ponto. A rodada acaba quando todos já jogaram ou quando o tempo termina; o
  anfitrião passa para a próxima ou ela começa sozinha em 5 segundos. Vence quem tiver mais
  pontos quando alguém alcança a meta; empate na liderança pede rodada de desempate. O padrão é
  uma chance por jogador por rodada.
  O anfitrião define meta, gêneros, coletâneas, anos, nota mínima, chances, tempo e se vale
  acertar qualquer filme da mesma coletânea (palpitar Velozes e Furiosos 9 quando é o 10).

## Limites conhecidos

- A sala da Batalha vive no navegador do anfitrião (sem servidor de jogo). Serve para jogar
  entre amigos; não há proteção contra quem inspeciona a rede. Se o anfitrião fechar a aba, a
  sala para; se só recarregar, ela volta.
- As fotos são as que o TMDB tem: algumas são de divulgação, e não um quadro exato do filme.
- Em desenvolvimento, `?yt=ID_DO_VIDEO` troca a cena simulada por um vídeo do YouTube, para
  testar o provedor de trailer sem chave do TMDB.

## Créditos

Dados e imagens dos filmes vêm do [TMDB](https://www.themoviedb.org). O rodapé de todas as telas
mostra o logo e o aviso que os [termos da API](https://www.themoviedb.org/api-terms-of-use) exigem:
"This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved
by TMDB."
