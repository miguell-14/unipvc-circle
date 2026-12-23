// Dados fictícios usados pelo seed.js. As organizações são inventadas.

// Os emails usam o domínio .test, reservado para testes: nunca pertence a
// ninguém. A palavra-passe de todos é o DEMO_PASSWORD do .env.
const estudantes = [
  { nome: 'Estudante Demo', email: 'estudante@demo.test' },
  // Não segue ninguém: serve para mostrar que o feed e os avisos em tempo
  // real só chegam a quem segue a organização.
  { nome: 'Estudante Demo 2', email: 'estudante2@demo.test' },
];

// "conta" é quem gere a organização: cada uma precisa da sua.
const organizacoes = [
  {
    conta: { nome: 'Organização Demo', email: 'organizacao@demo.test' },
    nome: 'Núcleo de Informática',
    tipo: 'nucleo',
    descricao: 'Núcleo fictício de Informática. Workshops, maratonas de programação e noites de jogos.',
  },
  {
    conta: { nome: 'Gestão Núcleo Traço', email: 'traco@demo.test' },
    nome: 'Núcleo Traço',
    tipo: 'nucleo',
    descricao: 'Núcleo fictício de Design. Exposições, oficinas e conversas sobre portefólios.',
  },
  {
    conta: { nome: 'Gestão Maré Alta', email: 'marealta@demo.test' },
    nome: 'Associação Maré Alta',
    tipo: 'associacao',
    descricao: 'Associação de estudantes fictícia. Festas, concertos e apoio a quem chega.',
  },
  {
    conta: { nome: 'Gestão Vento Norte', email: 'ventonorte@demo.test' },
    nome: 'Clube Vento Norte',
    tipo: 'nucleo',
    descricao: 'Grupo desportivo fictício. Torneios e aulas abertas para todos os níveis.',
  },
];

// Fotografias do Unsplash, de utilização livre. Alguns eventos ficam sem
// imagem de propósito, para o frontend ser testado nos dois casos.
const foto = (id) => `https://images.unsplash.com/photo-${id}?w=800&q=70&fm=jpg`;

// "dia" conta a partir do dia em que se corre o seed (-2 é anteontem, 0 é
// hoje) e "duracao" é em horas. Assim há sempre eventos passados, a decorrer e
// futuros, seja qual for a semana de testes.
const eventos = [
  // Já terminaram
  {
    organizacao: 'Núcleo de Informática', titulo: 'Workshop de Git e GitHub', categoria: 'academico',
    dia: -6, hora: '14:30', duracao: 2, local: 'Sala 2.3, ESTG',
    descricao: 'Do primeiro commit ao primeiro Pull Request. Traz o teu portátil.',
    imagem: foto('1523240795612-9a054b0db644'),
  },
  {
    organizacao: 'Associação Maré Alta', titulo: 'Noite de microfone aberto', categoria: 'cultura',
    dia: -4, hora: '21:30', duracao: 2.5, local: 'Bar da associação',
    descricao: 'Música, poesia ou stand-up: o palco é de quem quiser subir.',
  },
  {
    organizacao: 'Clube Vento Norte', titulo: 'Corrida à beira-rio', categoria: 'desporto',
    dia: -2, hora: '09:30', duracao: 1.5, local: 'Jardim da Marginal',
    descricao: 'Cinco quilómetros em ritmo de conversa. Ninguém fica para trás.',
    imagem: foto('1552674605-db6ffd4facb5'),
  },

  // A decorrer quando se corre o seed: começaram há pouco
  {
    organizacao: 'Núcleo de Informática', titulo: 'Maratona de programação', categoria: 'academico',
    agora: true, duracao: 8, local: 'Laboratório 1, ESTG',
    descricao: 'Equipas de três, um problema por hora e pizza ao jantar.',
    imagem: foto('1519389950473-47ba0277781c'),
  },
  {
    organizacao: 'Associação Maré Alta', titulo: 'Feira de trocas', categoria: 'cultura',
    agora: true, duracao: 5, local: 'Átrio da ESTG',
    descricao: 'Livros, apontamentos e roupa: traz o que já não usas e leva outra coisa.',
  },

  // Próximos dias
  {
    organizacao: 'Núcleo Traço', titulo: 'Exposição de cartazes', categoria: 'cultura',
    dia: 1, hora: '10:00', duracao: 8, local: 'Biblioteca',
    descricao: 'Trabalhos dos estudantes de Design feitos durante o semestre.',
  },
  {
    organizacao: 'Clube Vento Norte', titulo: 'Torneio de futebol de 7', categoria: 'desporto',
    dia: 1, hora: '18:00', duracao: 3, local: 'Campo sintético',
    descricao: 'Equipas mistas. As inscrições fecham na véspera.',
    imagem: foto('1574629810360-7efbbe195018'),
  },
  {
    // Passa da meia-noite: tem de continuar na agenda até às 5h.
    organizacao: 'Associação Maré Alta', titulo: 'Festa Maré Alta', categoria: 'festas',
    dia: 2, hora: '23:00', duracao: 6, local: 'Pavilhão da associação',
    descricao: 'DJ até às 5h. Entrada com cartão de estudante.',
    imagem: foto('1492684223066-81342ee5ff30'),
  },
  {
    organizacao: 'Núcleo de Informática', titulo: 'Noite de jogos de tabuleiro', categoria: 'festas',
    dia: 3, hora: '21:00', duracao: 3.5, local: 'Sala de convívio, ESTG',
    descricao: 'Temos jogos para todos. Também podes trazer os teus.',
    imagem: foto('1610890716171-6b1bb98ffd09'),
  },
  {
    organizacao: 'Núcleo Traço', titulo: 'Oficina de pintura', categoria: 'cultura',
    dia: 4, hora: '14:00', duracao: 3, local: 'Ateliê 2',
    descricao: 'Para quem nunca pegou num pincel. O material está incluído.',
    imagem: foto('1513364776144-60967b0f800f'),
  },
  {
    organizacao: 'Núcleo de Informática', titulo: 'Sessão de dúvidas de Programação', categoria: 'academico',
    dia: 5, hora: '17:00', duracao: 2, local: 'Sala 1.4, ESTG',
    descricao: 'Alunos do 2.º e do 3.º ano ajudam a preparar o exame.',
  },
  {
    organizacao: 'Clube Vento Norte', titulo: 'Aula aberta de surf', categoria: 'desporto',
    dia: 6, hora: '09:30', duracao: 2.5, local: 'Praia do Cabedelo',
    descricao: 'Fato e prancha incluídos. Só precisas de saber nadar.',
    imagem: foto('1502680390469-be75c86b636f'),
  },
  {
    organizacao: 'Associação Maré Alta', titulo: 'Concerto das bandas da casa', categoria: 'cultura',
    dia: 9, hora: '21:30', duracao: 3, local: 'Auditório',
    descricao: 'Três bandas formadas por estudantes, na mesma noite.',
    imagem: foto('1501281668745-f7f57925c3b4'),
  },
  {
    // Cancelado, para se ver o motivo na agenda.
    organizacao: 'Associação Maré Alta', titulo: 'Jantar de curso', categoria: 'festas',
    dia: 10, hora: '20:00', duracao: 3, local: 'Restaurante do centro',
    descricao: 'Jantar convívio aberto a todos os cursos.',
    motivoCancelamento: 'O restaurante fechou para obras. Vamos marcar nova data em breve.',
  },
  {
    organizacao: 'Clube Vento Norte', titulo: 'Voleibol na praia', categoria: 'desporto',
    dia: 14, hora: '15:00', duracao: 3, local: 'Praia Norte',
    descricao: 'Jogos rápidos, equipas sorteadas na hora.',
    imagem: foto('1612872087720-bb876e2e67d1'),
  },
];

// O que cada estudante segue e marcou.
const seguidas = [
  { email: 'estudante@demo.test', organizacao: 'Núcleo de Informática' },
  { email: 'estudante@demo.test', organizacao: 'Associação Maré Alta' },
];
const marcacoes = [
  { email: 'estudante@demo.test', evento: 'Noite de jogos de tabuleiro', tipo: 'vou' },
  { email: 'estudante2@demo.test', evento: 'Noite de jogos de tabuleiro', tipo: 'vou' },
  { email: 'estudante@demo.test', evento: 'Festa Maré Alta', tipo: 'interesse' },
];

// Comentários, por ordem. "email" é a conta de quem escreve, e pode ser a de uma
// organização a responder.
const comentarios = [
  { email: 'estudante2@demo.test', evento: 'Noite de jogos de tabuleiro', texto: 'Posso levar uma amiga de outra escola?' },
  { email: 'organizacao@demo.test', evento: 'Noite de jogos de tabuleiro', texto: 'Podes, é só trazer o cartão de estudante.' },
  { email: 'estudante@demo.test', evento: 'Noite de jogos de tabuleiro', texto: 'Eu levo dois baralhos de cartas.' },
  { email: 'estudante@demo.test', evento: 'Festa Maré Alta', texto: 'Há bengaleiro?' },
  { email: 'marealta@demo.test', evento: 'Festa Maré Alta', texto: 'Há, do lado direito da entrada.' },
];

// Avisos das organizações, por ordem. Sem "evento", o aviso é geral.
const avisos = [
  { organizacao: 'Núcleo de Informática', texto: 'Procuramos novos membros. Aparece na sala do núcleo às quartas, entre as 14h e as 16h.' },
  { organizacao: 'Associação Maré Alta', evento: 'Festa Maré Alta', texto: 'O bengaleiro custa 1 €. Traz moedas.' },
  { organizacao: 'Núcleo de Informática', evento: 'Noite de jogos de tabuleiro', texto: 'As portas abrem meia hora mais cedo, às 20h30.' },
];

module.exports = { estudantes, organizacoes, eventos, seguidas, marcacoes, comentarios, avisos };
