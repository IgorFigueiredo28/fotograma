import type { Catalogo, Colecao, Genero, Movie, MovieLite } from './tipos';
import { normalizar } from './tempo';

/**
 * Catálogo de demonstração, usado quando não há TMDB_API_KEY.
 * Em vez de trailer, cada filme traz pistas em texto espalhadas pela
 * "duração": o momento escolhido na película decide qual pista aparece.
 */

interface FilmeMock extends Movie {
  nota: number;
  generoIds: number[];
  pistas: string[];
}

export const GENEROS_MOCK: Genero[] = [
  { id: 28, nome: 'Ação' },
  { id: 12, nome: 'Aventura' },
  { id: 16, nome: 'Animação' },
  { id: 35, nome: 'Comédia' },
  { id: 80, nome: 'Crime' },
  { id: 18, nome: 'Drama' },
  { id: 10751, nome: 'Família' },
  { id: 14, nome: 'Fantasia' },
  { id: 878, nome: 'Ficção científica' },
  { id: 10749, nome: 'Romance' },
  { id: 53, nome: 'Suspense' },
  { id: 27, nome: 'Terror' },
];

const nomeDoGenero = new Map(GENEROS_MOCK.map((g) => [g.id, g.nome]));

function f(
  id: number,
  titlePt: string,
  titleEn: string,
  year: number,
  director: string,
  generoIds: number[],
  nota: number,
  overview: string,
  pistas: string[],
): FilmeMock {
  return {
    id,
    titlePt,
    titleEn,
    year,
    director,
    generoIds,
    nota,
    overview,
    pistas,
    genres: generoIds.map((g) => nomeDoGenero.get(g) ?? ''),
    poster: null,
    backdrop: null,
    colecao: null,
    cena: { provider: 'simulada', id },
  };
}

export const FILMES_MOCK: FilmeMock[] = [
  f(603, 'Matrix', 'The Matrix', 1999, 'Lana Wachowski e Lilly Wachowski', [28, 878], 8.2,
    'Um programador descobre que o mundo em que vive é uma simulação e se junta a um grupo que luta para libertar a humanidade das máquinas.',
    [
      'Um programador segue uma tatuagem de coelho branco até uma boate.',
      'Duas pílulas na palma das mãos: uma azul, uma vermelha.',
      'Ele acorda numa cápsula, ligado a cabos, entre milhões de outras.',
      'Num dojô virtual, o aluno aprende kung fu em segundos.',
      'No terraço, ele se curva para trás e as balas passam em câmera lenta.',
    ]),
  f(604, 'Matrix Reloaded', 'The Matrix Reloaded', 2003, 'Lana Wachowski e Lilly Wachowski', [28, 878], 7.0,
    'Com as máquinas a caminho da última cidade humana, o escolhido procura a fonte do sistema e encontra respostas que abalam sua fé.',
    [
      'Uma cidade subterrânea dança numa caverna antes da guerra.',
      'No pátio, um homem de terno se multiplica em dezenas de cópias.',
      'Gêmeos de tranças brancas atravessam paredes como fantasmas.',
      'Perseguição na rodovia, com luta em cima de um caminhão em movimento.',
      'Numa sala forrada de telas, um senhor de barba branca explica o sistema.',
    ]),
  f(120, 'O Senhor dos Anéis: A Sociedade do Anel', 'The Lord of the Rings: The Fellowship of the Ring', 2001, 'Peter Jackson', [12, 14, 28], 8.4,
    'Um jovem herda um anel capaz de destruir o mundo e parte com oito companheiros para levá-lo ao único lugar onde pode ser desfeito.',
    [
      'Numa vila de casas redondas, o aniversariante some no meio do discurso.',
      'Cavaleiros de capa preta farejam a estrada atrás de quatro pequenos viajantes.',
      'Num conselho entre elfos, nove voluntários se oferecem para uma jornada.',
      'Na ponte de pedra de uma mina, um mago encara um demônio de fogo.',
      'À beira do rio, o grupo se separa e dois amigos seguem sozinhos de barco.',
    ]),
  f(121, 'O Senhor dos Anéis: As Duas Torres', 'The Lord of the Rings: The Two Towers', 2002, 'Peter Jackson', [12, 14, 28], 8.4,
    'Separados, os companheiros enfrentam duas frentes: uma fortaleza cercada por um exército e a travessia rumo à terra sombria, guiada por uma criatura traiçoeira.',
    [
      'Uma criatura magra de olhos enormes guia dois viajantes por um pântano de mortos.',
      'Árvores que andam e falam carregam dois pequenos nos galhos.',
      'Um rei enfeitiçado é libertado por um mago agora vestido de branco.',
      'Sob chuva, uma fortaleza no desfiladeiro resiste a dez mil soldados.',
      'Ao amanhecer, cavaleiros descem a encosta com o sol nas costas.',
    ]),
  f(122, 'O Senhor dos Anéis: O Retorno do Rei', 'The Lord of the Rings: The Return of the King', 2003, 'Peter Jackson', [12, 14, 28], 8.5,
    'Enquanto os reinos dos homens travam a batalha decisiva, dois amigos exaustos sobem a montanha onde o anel foi forjado.',
    [
      'Fogueiras se acendem de montanha em montanha pedindo socorro.',
      'Uma aranha gigante embrulha um viajante em teia num túnel escuro.',
      'Um exército de fantasmas esverdeados cumpre uma promessa antiga.',
      'Elefantes colossais avançam contra uma cidade branca construída em andares.',
      'Na beira de um vulcão, alguém hesita em soltar um objeto de ouro.',
    ]),
  f(598, 'Cidade de Deus', 'City of God', 2002, 'Fernando Meirelles', [18, 80], 8.4,
    'Numa favela do Rio, dois meninos crescem por caminhos opostos: um vira fotógrafo, o outro, o traficante mais temido do lugar.',
    [
      'Uma galinha foge por vielas e um bando armado corre atrás dela.',
      'Um menino sonha em ser fotógrafo e ganha a primeira câmera.',
      'Anos 70: um baile de despedida termina em tragédia.',
      'Um garoto é obrigado a escolher entre levar um tiro na mão ou no pé.',
      'No meio da rua, um jovem com a câmera fica entre a quadrilha e a polícia.',
    ]),
  f(666, 'Central do Brasil', 'Central Station', 1998, 'Walter Salles', [18], 8.0,
    'Uma professora aposentada que escreve cartas para analfabetos acaba atravessando o país com um menino em busca do pai dele.',
    [
      'Numa estação de trem lotada, uma mulher escreve cartas para quem não sabe escrever.',
      'Um menino fica sozinho depois de um acidente na porta da estação.',
      'Uma viagem de ônibus e caminhão cruza o sertão nordestino.',
      'Numa romaria iluminada por velas, a mulher desmaia no meio da multidão.',
      'De madrugada, ela vai embora e escreve uma carta chorando no ônibus.',
    ]),
  f(238, 'O Poderoso Chefão', 'The Godfather', 1972, 'Francis Ford Coppola', [18, 80], 8.7,
    'O patriarca de uma família mafiosa de Nova York sofre um atentado, e o filho que queria distância dos negócios acaba assumindo o comando.',
    [
      'No casamento da filha, um homem recebe pedidos de favor num escritório escuro.',
      'Um produtor de cinema acorda com uma surpresa sangrenta na cama.',
      'Num restaurante, um revólver espera escondido atrás da descarga do banheiro.',
      'Um carro é metralhado numa cabine de pedágio.',
      'Durante um batizado, acertos de contas acontecem pela cidade.',
    ]),
  f(597, 'Titanic', 'Titanic', 1997, 'James Cameron', [18, 10749], 7.9,
    'Uma jovem da alta sociedade e um artista sem dinheiro se apaixonam a bordo de um transatlântico em sua primeira e última viagem.',
    [
      'Um jovem ganha passagens de navio no pôquer, minutos antes da partida.',
      'Na proa, de braços abertos, ela diz que está voando.',
      'Ele desenha a moça usando apenas um colar com uma pedra azul.',
      'Vigias avistam um bloco de gelo tarde demais.',
      'Músicos continuam tocando enquanto o convés se inclina.',
    ]),
  f(329, 'Jurassic Park: O Parque dos Dinossauros', 'Jurassic Park', 1993, 'Steven Spielberg', [12, 878], 7.9,
    'Um milionário convida cientistas para avaliar seu parque numa ilha remota, onde as atrações foram recriadas a partir de DNA pré-histórico.',
    [
      'Um mosquito preso em âmbar enfeita a ponta de uma bengala.',
      'Num copo de água, a superfície treme a cada passo distante.',
      'Sob chuva, uma cerca elétrica desligada e um jipe parado.',
      'Duas crianças se escondem numa cozinha industrial de criaturas que abrem portas.',
      'No saguão, um esqueleto desaba enquanto uma faixa cai do teto.',
    ]),
  f(105, 'De Volta para o Futuro', 'Back to the Future', 1985, 'Robert Zemeckis', [12, 35, 878], 8.3,
    'Um adolescente vai parar trinta anos no passado, atrapalha o encontro dos próprios pais e precisa consertar tudo para continuar existindo.',
    [
      'Um adolescente de colete vermelho anda de skate agarrado em carros.',
      'Num estacionamento, um carro de portas que abrem para cima some deixando rastros de fogo.',
      'Na lanchonete de 1955, ele encontra o próprio pai ainda jovem.',
      'No baile da escola, um solo de guitarra deixa a plateia muda.',
      'Um raio atinge a torre do relógio às 22h04.',
    ]),
  f(8587, 'O Rei Leão', 'The Lion King', 1994, 'Roger Allers e Rob Minkoff', [16, 10751, 18], 8.3,
    'Um filhote herdeiro do trono foge depois da morte do pai e, já adulto, precisa voltar para enfrentar o tio que tomou o reino.',
    [
      'Ao nascer do sol, animais da savana se reúnem diante de uma grande pedra.',
      'Um filhote é erguido no alto para todos verem.',
      'Um desfiladeiro, uma debandada e um pai que não acorda.',
      'Um suricato e um javali ensinam uma filosofia sem preocupações.',
      'Nas nuvens, a imagem do pai pede ao filho que se lembre de quem é.',
    ]),
  f(862, 'Toy Story', 'Toy Story', 1995, 'John Lasseter', [16, 10751, 35], 8.0,
    'O brinquedo preferido de um menino sente o posto ameaçado quando chega um boneco novo, cheio de luzes e certezas.',
    [
      'Um caubói de pano comanda uma reunião no quarto de um menino.',
      'O presente de aniversário é um patrulheiro espacial que acredita ser de verdade.',
      'Numa máquina de pegar bichinhos, pequenos alienígenas veneram a garra.',
      'No quarto do vizinho, brinquedos remendados com peças trocadas.',
      'Um foguete preso nas costas e uma queda com estilo.',
    ]),
  f(863, 'Toy Story 2', 'Toy Story 2', 1999, 'John Lasseter', [16, 10751, 35], 7.6,
    'Um boneco raro é levado por um colecionador, e os amigos atravessam a cidade para resgatá-lo antes que ele vá parar num museu.',
    [
      'Um colecionador leva um boneco de caubói numa venda de garagem.',
      'O boneco descobre que foi astro de um seriado antigo em preto e branco.',
      'Uma vaqueira relembra a dona que cresceu e a deixou numa caixa.',
      'Brinquedos atravessam uma avenida escondidos debaixo de cones de trânsito.',
      'No aeroporto, uma perseguição pelas esteiras de bagagem.',
    ]),
  f(129, 'A Viagem de Chihiro', 'Spirited Away', 2001, 'Hayao Miyazaki', [16, 14, 10751], 8.5,
    'A caminho da casa nova, uma menina entra num mundo de espíritos e precisa trabalhar numa casa de banhos para salvar os pais.',
    [
      'Depois de um túnel, uma família chega a um parque abandonado e os pais devoram um banquete.',
      'Os pais viram porcos e a menina fica sozinha quando anoitece.',
      'Numa casa de banhos para espíritos, uma bruxa toma o nome dela.',
      'Um espírito de máscara oferece ouro e engole funcionários.',
      'Um trem corre sobre a água levando passageiros em silhueta.',
    ]),
  f(496243, 'Parasita', 'Parasite', 2019, 'Bong Joon-ho', [35, 53, 18], 8.5,
    'Uma família sem dinheiro se infiltra, um por um, na casa de uma família rica, até que um segredo guardado no porão vira tudo do avesso.',
    [
      'Num apartamento no subsolo, uma família procura sinal de wi-fi perto do vaso sanitário.',
      'Um amigo traz de presente uma pedra que promete riqueza.',
      'Um por um, todos da família arrumam emprego na mesma mansão.',
      'Numa noite de chuva, a antiga governanta toca a campainha e pede para descer ao porão.',
      'Uma festa de aniversário no jardim termina em caos.',
    ]),
  f(157336, 'Interestelar', 'Interstellar', 2014, 'Christopher Nolan', [12, 18, 878], 8.4,
    'Com a Terra à beira do colapso, um ex-piloto deixa os filhos para procurar um novo lar para a humanidade do outro lado de um buraco de minhoca.',
    [
      'Tempestades de poeira cobrem plantações de milho.',
      'Uma estante derruba livros sozinha no quarto de uma menina.',
      'Num planeta de mar raso, cada hora custa sete anos.',
      'Um robô retangular faz piadas com nível de humor ajustável.',
      'Atrás da estante, um pai tenta falar com a filha usando um relógio.',
    ]),
  f(27205, 'A Origem', 'Inception', 2010, 'Christopher Nolan', [28, 878, 12], 8.4,
    'Um ladrão especializado em roubar segredos de dentro dos sonhos recebe a missão inversa: plantar uma ideia na mente de um herdeiro.',
    [
      'Um pião gira sobre a mesa e ninguém sabe se vai cair.',
      'Uma rua de Paris se dobra sobre si mesma.',
      'Num corredor de hotel que gira, dois homens lutam sem gravidade.',
      'Uma van cai de uma ponte em câmera muito lenta.',
      'Uma fortaleza na neve guarda um cofre dentro de um sonho.',
    ]),
  f(155, 'Batman: O Cavaleiro das Trevas', 'The Dark Knight', 2008, 'Christopher Nolan', [28, 80, 18], 8.5,
    'Um criminoso de rosto pintado espalha o caos pela cidade e leva o vigilante mascarado, um promotor e um comissário ao limite.',
    [
      'Assaltantes com máscaras de palhaço se eliminam durante um roubo a banco.',
      'Um truque de mágica faz um lápis desaparecer.',
      'Um caminhão capota de frente numa avenida.',
      'Num hospital, um homem vestido de enfermeira aperta um detonador.',
      'Duas balsas, dois detonadores e uma escolha até a meia-noite.',
    ]),
  f(680, 'Pulp Fiction: Tempo de Violência', 'Pulp Fiction', 1994, 'Quentin Tarantino', [53, 80], 8.5,
    'Dois matadores, um boxeador, a mulher de um chefão e um casal de assaltantes têm as histórias cruzadas em Los Angeles, fora de ordem.',
    [
      'Um casal decide assaltar a lanchonete onde toma café.',
      'Dois homens de terno discutem hambúrgueres dentro do carro.',
      'Um concurso de twist num restaurante temático dos anos 50.',
      'Uma maleta se abre e ilumina o rosto de quem olha.',
      'Um boxeador volta ao apartamento para buscar um relógio de ouro.',
    ]),
  f(13, 'Forrest Gump: O Contador de Histórias', 'Forrest Gump', 1994, 'Robert Zemeckis', [35, 18, 10749], 8.5,
    'Sentado num banco de praça, um homem simples conta como atravessou, quase sem querer, décadas da história americana.',
    [
      'Uma pena branca flutua até pousar aos pés de um homem num banco de praça.',
      'Um menino de aparelho nas pernas descobre que consegue correr.',
      'Na selva, sob chuva sem fim, ele carrega os companheiros feridos.',
      'Um barco de pesca de camarão resiste a um furacão.',
      'Barbudo, ele atravessa o país correndo sem motivo aparente.',
    ]),
  f(274, 'O Silêncio dos Inocentes', 'The Silence of the Lambs', 1991, 'Jonathan Demme', [80, 18, 53], 8.3,
    'Uma agente em formação entrevista um psiquiatra canibal preso para conseguir pistas sobre outro assassino ainda à solta.',
    [
      'Uma estagiária do FBI corre sozinha por uma pista de treinamento na floresta.',
      'No fim do corredor, um preso espera de pé atrás de um vidro.',
      'Uma mariposa é encontrada na garganta de uma vítima.',
      'Um prisioneiro de máscara é transportado amarrado num carrinho.',
      'No escuro total, alguém a observa com óculos de visão noturna.',
    ]),
  f(578, 'Tubarão', 'Jaws', 1975, 'Steven Spielberg', [27, 53, 12], 7.7,
    'Numa cidade de veraneio, um xerife, um biólogo e um pescador saem ao mar para caçar o animal que vem atacando banhistas.',
    [
      'Um banho de mar à noite termina com alguém puxado para baixo.',
      'O prefeito insiste em manter a praia aberta no feriado.',
      'Uma barbatana corta a água entre os banhistas.',
      'Três homens comparam cicatrizes numa cabine de barco.',
      'Ao ver o bicho de perto, o xerife avisa que vão precisar de um barco maior.',
    ]),
  f(11, 'Guerra nas Estrelas', 'Star Wars', 1977, 'George Lucas', [12, 28, 878], 8.2,
    'Um jovem fazendeiro de um planeta deserto se junta a um velho mestre, um contrabandista e dois robôs para resgatar uma princesa e destruir uma estação bélica.',
    [
      'Uma nave pequena foge de outra gigantesca sobre um planeta de areia.',
      'Um pequeno robô projeta o holograma de uma princesa pedindo ajuda.',
      'Um jovem fazendeiro olha dois sóis se pondo no deserto.',
      'Numa cantina, uma banda toca para criaturas de todos os tipos.',
      'Pilotos mergulham na trincheira de uma estação do tamanho de uma lua.',
    ]),
  f(601, 'E.T.: O Extraterrestre', 'E.T. the Extra-Terrestrial', 1982, 'Steven Spielberg', [878, 12, 10751], 7.5,
    'Um menino solitário encontra uma criatura esquecida na Terra e, com os irmãos, tenta ajudá-la a voltar para casa antes que os adultos a encontrem.',
    [
      'Um rastro de confeitos coloridos leva um visitante para dentro de casa.',
      'No armário, uma criatura se esconde entre bichos de pelúcia.',
      'Um dedo se ilumina e cura um machucado.',
      'Coberto por um lençol, alguém passeia no Dia das Bruxas.',
      'Uma bicicleta cruza o céu na frente da lua cheia.',
    ]),
  f(694, 'O Iluminado', 'The Shining', 1980, 'Stanley Kubrick', [27, 53], 8.2,
    'Um escritor aceita cuidar de um hotel isolado durante o inverno e, preso pela neve com a mulher e o filho, vai perdendo a razão.',
    [
      'Um carro amarelo sobe sozinho uma estrada de montanha.',
      'Um menino pedala um triciclo por corredores de carpete estampado.',
      'Duas meninas de vestido azul esperam no fim do corredor.',
      'Centenas de páginas datilografadas repetem a mesma frase.',
      'Um machado abre a porta do banheiro.',
    ]),
  f(7347, 'Tropa de Elite', 'Elite Squad', 2007, 'José Padilha', [18, 28, 80], 8.0,
    'Um capitão do batalhão de operações especiais do Rio, exausto e prestes a ser pai, procura entre dois aspirantes quem possa ficar no seu lugar.',
    [
      'Um capitão de farda preta narra a rotina e procura um substituto.',
      'Recrutas enfrentam um curso de formação brutal, com comida jogada no chão.',
      'Dois amigos policiais se revoltam com a corrupção no batalhão.',
      'Uma operação no morro acontece às vésperas da visita do papa.',
      'Um aspirante segura uma espingarda e precisa provar que está pronto.',
    ]),
  f(40096, 'O Auto da Compadecida', "A Dog's Will", 2000, 'Guel Arraes', [35, 12], 8.4,
    'No sertão da Paraíba, um mentiroso de bom coração e seu amigo medroso enganam meio mundo para sobreviver, até prestarem contas no além.',
    [
      'Dois amigos pobres vivem de pequenos golpes numa cidadezinha do sertão.',
      'Um enterro em latim é encomendado para uma cachorra.',
      'Um gato que solta dinheiro é vendido à mulher do padeiro.',
      'Uma gaita que promete ressuscitar gente engana um cangaceiro.',
      'No julgamento final, uma santa intercede pelos acusados.',
    ]),
  f(550, 'Clube da Luta', 'Fight Club', 1999, 'David Fincher', [18, 53], 8.4,
    'Um funcionário de escritório com insônia conhece um vendedor carismático, e os dois fundam um clube secreto que sai do controle.',
    [
      'Um homem com insônia frequenta grupos de apoio para doenças que não tem.',
      'Num voo, ele conhece um vendedor de sabonetes.',
      'No estacionamento de um bar, um pede ao outro que o acerte com força.',
      'Num porão, homens ouvem regras, e a primeira é não falar sobre aquilo.',
      'De mãos dadas, um casal vê prédios desabarem pela janela.',
    ]),
  f(98, 'Gladiador', 'Gladiator', 2000, 'Ridley Scott', [28, 18, 12], 8.2,
    'Traído pelo novo imperador, um general romano perde a família, vira escravo e luta nas arenas para chegar até quem o destruiu.',
    [
      'Uma mão passa por um campo de trigo dourado.',
      'Na floresta gelada, um general comanda o ataque contra os bárbaros.',
      'Um imperador idoso é sufocado pelo próprio filho.',
      'Na arena, um homem de elmo revela o nome diante do imperador.',
      'Tigres acorrentados avançam durante um duelo.',
    ]),
  f(12, 'Procurando Nemo', 'Finding Nemo', 2003, 'Andrew Stanton', [16, 10751], 7.8,
    'Um peixe-palhaço medroso cruza o oceano, ao lado de uma companheira desmemoriada, para resgatar o filho levado por um mergulhador.',
    [
      'Um peixe-palhaço superprotetor leva o filho para o primeiro dia de aula.',
      'Um mergulhador captura um peixinho perto de um barco.',
      'Uma peixe azul esquece tudo a cada minuto e continua a nadar.',
      'Tubarões fazem uma reunião e juram que peixes são amigos.',
      'Num aquário de consultório de dentista, os peixes planejam a fuga.',
    ]),
  f(671, 'Harry Potter e a Pedra Filosofal', "Harry Potter and the Philosopher's Stone", 2001, 'Chris Columbus', [12, 14], 7.9,
    'Um órfão criado pelos tios descobre, aos onze anos, que é um bruxo famoso e começa a estudar numa escola de magia.',
    [
      'Um menino dorme num armário embaixo da escada.',
      'Cartas entram aos montes pela lareira e pelas frestas da casa.',
      'Uma plataforma de trem escondida entre a nove e a dez.',
      'Um chapéu falante decide o destino dos novatos.',
      'Um xadrez gigante em que as peças se destroem de verdade.',
    ]),
];

const COLECOES_MOCK: (Colecao & { partes: number[] })[] = [
  { id: 119, nome: 'O Senhor dos Anéis: Coleção', partes: [120, 121, 122] },
  { id: 2344, nome: 'Matrix: Coleção', partes: [603, 604] },
  { id: 10194, nome: 'Toy Story: Coleção', partes: [862, 863] },
];

const porId = new Map(FILMES_MOCK.map((m) => [m.id, m]));

for (const c of COLECOES_MOCK) {
  for (const parte of c.partes) {
    const filme = porId.get(parte);
    if (filme) filme.colecao = { id: c.id, nome: c.nome };
  }
}

/** Pistas do filme, para a cena simulada. */
export function pistasDe(id: number): string[] | null {
  return porId.get(id)?.pistas ?? null;
}

const resumo = (m: FilmeMock): MovieLite => ({
  id: m.id,
  titlePt: m.titlePt,
  titleEn: m.titleEn,
  year: m.year,
});

/**
 * Só em desenvolvimento: ?yt=ID troca a cena simulada por aquele vídeo do
 * YouTube, para testar o provedor real sem chave do TMDB.
 */
function videoDeTeste(): string | null {
  if (!import.meta.env.DEV) return null;
  return new URLSearchParams(window.location.search).get('yt');
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const catalogoMock: Catalogo = {
  modo: 'mock',

  async buscar(q) {
    const termo = normalizar(q);
    if (termo.length < 2) return [];
    return FILMES_MOCK.filter(
      (m) => normalizar(m.titlePt).includes(termo) || normalizar(m.titleEn).includes(termo),
    )
      .slice(0, 8)
      .map(resumo);
  },

  async filme(id) {
    await espera(120);
    const m = porId.get(id);
    if (!m) throw new Error('Filme não encontrado.');
    const { nota: _nota, generoIds: _ids, pistas: _pistas, ...filme } = m;
    const yt = videoDeTeste();
    return yt ? { ...filme, cena: { provider: 'youtube', keys: [yt] } } : filme;
  },

  async descobrir(filtros) {
    const { generos = [], anoMin = 0, anoMax = 9999, notaMin = 0 } = filtros;
    const filmes = FILMES_MOCK.filter(
      (m) =>
        (m.year ?? 0) >= anoMin &&
        (m.year ?? 0) <= anoMax &&
        m.nota >= notaMin &&
        (generos.length === 0 || m.generoIds.some((g) => generos.includes(g))),
    ).map(resumo);
    return { filmes, totalPaginas: 1 };
  },

  async generos() {
    return GENEROS_MOCK;
  },

  async buscarColecoes(q) {
    const termo = normalizar(q);
    if (termo.length < 2) return [];
    return COLECOES_MOCK.filter((c) => normalizar(c.nome).includes(termo)).map(({ id, nome }) => ({
      id,
      nome,
    }));
  },

  async colecao(id) {
    const c = COLECOES_MOCK.find((x) => x.id === id);
    return (c?.partes ?? []).flatMap((p) => {
      const m = porId.get(p);
      return m ? [resumo(m)] : [];
    });
  },
};
