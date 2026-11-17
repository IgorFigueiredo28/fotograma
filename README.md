# Fotograma

Escolha um momento do filme na tira de película, veja 4 segundos e adivinhe o título.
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
| `TMDB_API_KEY` | só no servidor | filmes, títulos pt-BR e en-US, trailers |
| `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou `supabase_url` e `supabase`) | cliente, lidas no build | Batalha pela internet (Realtime) |
| `VITE_USAR_MOCKS=1` | cliente | força os mocks |

A chave do TMDB nunca chega ao navegador: o cliente só fala com `/api/tmdb`, que em
desenvolvimento é um middleware do Vite e em produção é a função serverless `api/tmdb.ts`
(formato Vercel). No Supabase basta um projeto com Realtime ligado; não há tabelas.

## Estrutura

```
api/tmdb.ts            função serverless (produção)
server/tmdb.ts         o proxy em si: operações fechadas, pt-BR e en-US juntos
src/
  cena/                SceneProvider (interface), YouTube, cena simulada, useCena
  componentes/         Palco, Pelicula, Timecode, Placar, Palpite, Creditos, Leader
  lib/                 catálogo (TMDB ou mock), sorteio com semente, armazenamento, rota
  modos/               Diario, Treino, RodadaSolo
  modos/batalha/       anfitriao (regras), transporte (Supabase ou BroadcastChannel), telas
  index.css            tokens em CSS variables e estilos da tira, do palco e do placar
```

Para outra fonte de cenas, implemente `SceneProvider` e registre em `src/cena/provedores.ts`.

## Regras, em resumo

- Cada acerto vale 1 ponto. A meta é 3, 5, 7, 10 ou um valor livre de 1 a 20.
- Diário: um filme por dia (semente pela data local), 3 chances, cada uma com um momento novo
  a pelo menos 10 s dos anteriores. Chance 2 mostra gênero e década; chance 3, ano e direção.
  Os acertos diários somam rumo à meta. Sequência e histórico ficam no `localStorage`.
- Treino: rodadas livres até a meta, com o tempo total.
- Batalha: o anfitrião define as regras; a cada rodada o projecionista da vez escolhe o momento
  e libera a cena. O primeiro acerto leva o ponto; sem acerto, o ponto é do projecionista.

## Limites conhecidos

- A sala da Batalha vive no navegador do anfitrião (sem servidor de jogo). Serve para jogar
  entre amigos; não há proteção contra quem inspeciona a rede. Se o anfitrião fechar a aba, a
  sala para; se só recarregar, ela volta.
- Trailers costumam mostrar o título perto do fim. O seletor cobre o vídeo inteiro, como pedido.
- Em desenvolvimento, `?yt=ID_DO_VIDEO` troca a cena simulada por um vídeo do YouTube, para
  testar o provedor real sem chave do TMDB.
