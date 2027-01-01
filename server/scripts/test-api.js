// Testa organizações, eventos, seguir, "Vou", feed, notificações, avisos,
// comentários, imagens e tempo real de ponta a ponta.
// Uso, dentro de server/:  npm run test:api
//
// Não precisa de outro terminal: arranca o seu próprio servidor, na porta 3999,
// e usa uma base de dados à parte no mesmo cluster do .env, que apaga no fim.
// Por isso nunca mexe nos dados do site público.
require('dotenv').config();
const crypto = require('node:crypto');

const BASE_DE_TESTE = 'unipvc-circle-teste';
const url = 'http://localhost:3999';

if (!process.env.MONGODB_URI) {
  console.error('Falta o MONGODB_URI no .env (ver o README).');
  process.exit(1);
}

// Trocamos as variáveis antes de carregar o servidor. O dotenv não substitui as
// que já existem, por isso o index.js usa estas e não as do .env.
const uri = new URL(process.env.MONGODB_URI);
uri.pathname = `/${BASE_DE_TESTE}`;
process.env.MONGODB_URI = uri.href;
process.env.PORT = '3999';
process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
require('../src/index.js');

const mongoose = require('mongoose');
const { io } = require('socket.io-client');
const modelos = require('../src/models');
const { hashPassword } = require('../src/utils/password');
const { setEmailTransport } = require('../src/services/email');
const { criaPedido, verifica, resumo } = require('./helpers');

const { User, Event, Follow, Attendance, Notification, Image, EmailToken } = modelos;
const pedido = criaPedido(url);
const password = crypto.randomBytes(12).toString('hex');

// Os emails não saem do processo: ficam nesta lista (ver main()).
let emails = [];
const guardaEmail = async (email) => { emails.push(email); };
// O token do último link enviado para este endereço.
const tokenPara = (para) => [...emails].reverse().find((e) => e.para === para)?.texto.match(/token=([\w-]+)/)?.[1];

const espera = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const daquiA = (horas) => new Date(Date.now() + horas * 60 * 60 * 1000).toISOString();

// Um evento válido, para mudar só o que interessa em cada teste.
const evento = (dados) => ({
  titulo: 'Evento de teste',
  categoria: 'cultura',
  inicio: daquiA(24),
  fim: daquiA(27),
  local: 'ESTG',
  ...dados,
});

async function preparar() {
  for (let i = 0; i < 40 && mongoose.connection.readyState !== 1; i += 1) await espera(500);
  // Última barreira antes de apagar dados: confirmar que a base é a de teste.
  if (mongoose.connection.name !== BASE_DE_TESTE) throw new Error('não consegui ligar à base de teste');
  for (const modelo of Object.values(modelos)) {
    await modelo.init(); // espera que os índices únicos estejam criados
    await modelo.deleteMany({}); // restos de um teste interrompido
  }
}

// Regista uma conta pela API, abre o link de confirmação que chegou por email
// e devolve { id, token }.
async function registar(nome, papel) {
  const email = `${nome.toLowerCase()}@teste.ipvc.pt`;
  await pedido('POST', '/auth/register', { corpo: { nome, email, password, papel } });
  const r = await pedido('POST', '/auth/confirm', { corpo: { token: tokenPara(email) } });
  return { id: r.json.user._id, token: r.json.token };
}

// Envia bytes para POST /images, como faz a app: o corpo é o próprio ficheiro,
// e não JSON. Devolve { status, json }.
async function enviarImagem(conta, bytes, tipo = 'image/jpeg') {
  const headers = { 'Content-Type': tipo };
  if (conta) headers.Authorization = `Bearer ${conta.token}`;
  const res = await fetch(`${url}/api/v1/images`, { method: 'POST', headers, body: bytes });
  return { status: res.status, json: await res.json().catch(() => null) };
}

// Liga um cliente Socket.IO e guarda tudo o que ele recebe.
function ligar(token) {
  const socket = io(url, { auth: { token }, reconnection: false, forceNew: true });
  const recebidos = [];
  socket.onAny((nome, dados) => recebidos.push({ nome, dados, hora: Date.now() }));
  return new Promise((resolve) => {
    socket.on('connect', () => resolve({ socket, recebidos, ligado: true }));
    socket.on('connect_error', (e) => resolve({ socket, recebidos, ligado: false, erro: e.message }));
  });
}

async function main() {
  await preparar();
  setEmailTransport(guardaEmail);
  let r;

  // O admin não se pode registar pela API, por isso é criado na base.
  await User.create({ nome: 'Admin', email: 'admin@teste.ipvc.pt', papel: 'admin', passwordHash: await hashPassword(password) });
  r = await pedido('POST', '/auth/login', { corpo: { email: 'admin@teste.ipvc.pt', password } });
  const admin = { token: r.json.token };
  const ana = await registar('Ana', 'estudante');
  const rui = await registar('Rui', 'estudante');
  const contaA = await registar('ContaA', 'organizacao');
  const contaB = await registar('ContaB', 'organizacao');

  console.log('\nOrganizações');
  r = await pedido('POST', '/events', { token: contaA.token, corpo: evento() });
  verifica('conta sem organização não publica -> 403', r.status === 403, r);

  r = await pedido('POST', '/organizations', {
    token: contaA.token,
    corpo: { nome: 'Núcleo A', tipo: 'nucleo', estadoValidacao: 'validada', logotipo: 'https://exemplo.pt/a.png' },
  });
  const orgA = r.json;
  verifica('criar -> 201, pendente mesmo que peça "validada"', r.status === 201 && orgA.estadoValidacao === 'pendente', r);

  r = await pedido('POST', '/organizations', { token: contaA.token, corpo: { nome: 'Outra', tipo: 'nucleo' } });
  verifica('segunda organização na mesma conta -> 409', r.status === 409 && /já tem uma/.test(r.json.erro), r);
  r = await pedido('POST', '/organizations', { token: contaB.token, corpo: { nome: 'Núcleo A', tipo: 'nucleo' } });
  verifica('nome repetido -> 409', r.status === 409 && /este nome/.test(r.json.erro), r);
  r = await pedido('POST', '/organizations', { token: ana.token, corpo: { nome: 'Núcleo X', tipo: 'nucleo' } });
  verifica('estudante não cria organizações -> 403', r.status === 403, r);

  r = await pedido('POST', '/events', { token: contaA.token, corpo: evento() });
  verifica('organização pendente não publica -> 403', r.status === 403, r);
  r = await pedido('GET', '/organizations');
  verifica('a lista pública não mostra as pendentes', r.status === 200 && r.json.length === 0, r);
  r = await pedido('GET', `/organizations/${orgA._id}`, { token: ana.token });
  verifica('página de uma pendente -> 404 para estudantes', r.status === 404, r);
  r = await pedido('GET', `/organizations/${orgA._id}`, { token: contaA.token });
  verifica('... mas 200 para o dono', r.status === 200, r);
  r = await pedido('PUT', `/organizations/${orgA._id}/follow`, { token: ana.token });
  verifica('não se segue uma organização pendente -> 404', r.status === 404, r);
  r = await pedido('GET', '/organizations?estado=pendente', { token: admin.token });
  verifica('o admin vê as pendentes', r.json.length === 1 && r.json[0]._id === orgA._id, r);
  verifica('... com o nome e o email de quem pediu, e mais nada',
    r.json[0].dono?.email === 'contaa@teste.ipvc.pt' && Object.keys(r.json[0].dono).sort().join() === '_id,email,nome', r);
  r = await pedido('GET', '/organizations?estado=pendente', { token: ana.token });
  verifica('para um estudante, "estado" é ignorado', r.json.length === 0, r);

  const validar = (id, estado, quem) =>
    pedido('PATCH', `/organizations/${id}/validation`, { token: quem.token, corpo: { estado } });
  r = await validar(orgA._id, 'validada', contaA);
  verifica('uma organização não se valida a si própria -> 403', r.status === 403, r);
  r = await validar(orgA._id, 'talvez', admin);
  verifica('estado de validação inventado -> 400', r.status === 400, r);
  r = await validar(orgA._id, 'rejeitada', admin);
  verifica('o admin rejeita', r.json.estadoValidacao === 'rejeitada', r);
  r = await pedido('PATCH', `/organizations/${orgA._id}`, { token: contaB.token, corpo: { nome: 'Roubada' } });
  verifica('editar a organização de outra conta -> 403', r.status === 403, r);
  r = await pedido('PATCH', `/organizations/${orgA._id}`, { token: contaA.token, corpo: { descricao: 'Dados corrigidos.' } });
  verifica('rejeitada que corrige os dados volta a pendente', r.json.estadoValidacao === 'pendente', r);
  r = await validar(orgA._id, 'validada', admin);
  verifica('o admin valida', r.json.estadoValidacao === 'validada', r);
  await validar(orgA._id, 'validada', admin);
  const avisosA = await Notification.find({ destinatario: contaA.id }).sort({ createdAt: 1 });
  verifica('o dono é avisado uma vez de cada decisão',
    avisosA.map((n) => n.tipo).join() === 'organizacao_rejeitada,organizacao_validada', avisosA);

  r = await pedido('POST', '/organizations', { token: contaB.token, corpo: { nome: 'Associação B', tipo: 'associacao' } });
  const orgB = r.json;
  await validar(orgB._id, 'validada', admin);
  r = await pedido('GET', '/organizations?tipo=associacao');
  verifica('filtrar por tipo', r.json.length === 1 && r.json[0].nome === 'Associação B', r);
  const listas = await Promise.all([undefined, ana.token, contaA.token].map((token) => pedido('GET', '/organizations', { token })));
  verifica('visitantes, estudantes e organizações só recebem o id do dono',
    listas.every((l) => l.json.length === 2 && l.json.every((org) => typeof org.dono === 'string')), listas.map((l) => l.json));

  console.log('\nEventos');
  const publicar = (conta, dados) => pedido('POST', '/events', { token: conta.token, corpo: evento(dados) });
  r = await pedido('POST', '/events', { corpo: evento() });
  verifica('publicar sem token -> 401', r.status === 401, r);
  r = await publicar(ana);
  verifica('publicar como estudante -> 403', r.status === 403, r);
  r = await pedido('POST', '/events', { token: contaA.token, corpo: {} });
  verifica('publicar sem dados -> 400 com a mensagem de cada campo',
    r.status === 400 && Object.keys(r.json.detalhes).sort().join() === 'categoria,fim,inicio,local,titulo', r);
  r = await publicar(contaA, { fim: daquiA(23) });
  verifica('fim antes do início -> 400', r.status === 400 && 'fim' in r.json.detalhes, r);
  r = await publicar(contaA, { inicio: daquiA(-5), fim: daquiA(-2), titulo: '' });
  verifica('evento no passado -> 400, junto com os outros erros',
    r.status === 400 && /passado/.test(r.json.detalhes.fim) && 'titulo' in r.json.detalhes, r);
  r = await publicar(contaA, { inicio: 'amanhã' });
  verifica('data mal escrita -> 400 em português', r.status === 400 && r.json.detalhes.inicio === 'Valor inválido.', r);
  r = await publicar(contaA, { descricao: 'a'.repeat(2001) });
  verifica('descrição demasiado longa -> 400', r.status === 400 && 'descricao' in r.json.detalhes, r);

  r = await publicar(contaA, { titulo: 'Festa A', categoria: 'festas', organizacao: orgB._id, estado: 'cancelado' });
  const festa = r.json;
  verifica('publicar -> 201, com a organização do token e não a do corpo',
    r.status === 201 && festa.organizacao._id === orgA._id && festa.estado === 'ativo', r);
  verifica('o evento traz logótipo, contagens e minhaPresenca',
    festa.organizacao.logotipo === 'https://exemplo.pt/a.png' && festa.contagens.vou === 0 && festa.minhaPresenca === null, r);
  r = await publicar(contaB, { titulo: 'Torneio B', categoria: 'desporto', inicio: daquiA(48), fim: daquiA(50) });
  const torneio = r.json;

  r = await pedido('PATCH', `/events/${torneio._id}`, { token: contaA.token, corpo: { titulo: 'Roubado' } });
  verifica('organização A edita evento da B -> 403', r.status === 403, r);
  r = await pedido('POST', `/events/${torneio._id}/cancel`, { token: contaA.token, corpo: { motivoCancelamento: 'x' } });
  verifica('organização A cancela evento da B -> 403', r.status === 403, r);
  r = await pedido('PATCH', `/events/${festa._id}`, { token: contaA.token, corpo: { inicio: daquiA(30) } });
  verifica('mudar só o início para depois do fim -> 400', r.status === 400 && 'fim' in r.json.detalhes, r);
  r = await pedido('PATCH', `/events/${festa._id}`, { token: contaA.token, corpo: { titulo: 'Festa de Natal', estado: 'cancelado' } });
  verifica('editar -> 200, e o PATCH não mexe no estado',
    r.status === 200 && r.json.titulo === 'Festa de Natal' && r.json.estado === 'ativo', r);
  r = await pedido('GET', `/events/${new mongoose.Types.ObjectId()}`);
  verifica('evento que não existe -> 404', r.status === 404, r);
  r = await pedido('GET', '/events/abc');
  verifica('id mal formado -> 400', r.status === 400, r);

  console.log('\nAgenda e filtros');
  const titulos = (resposta) => resposta.json.eventos.map((e) => e.titulo).join();
  // A API não deixa publicar eventos passados, por isso criam-se na base.
  await Event.create([
    { ...evento({ titulo: 'Acabou', inicio: daquiA(-30), fim: daquiA(-26) }), organizacao: orgA._id },
    { ...evento({ titulo: 'Começou ontem', inicio: daquiA(-25), fim: daquiA(2) }), organizacao: orgA._id },
  ]);
  r = await pedido('GET', '/events');
  verifica('mostra o que ainda não terminou, por data (mesmo que tenha começado ontem)',
    titulos(r) === 'Começou ontem,Festa de Natal,Torneio B', titulos(r));
  const agora = new Date().toISOString();
  r = await pedido('GET', `/events?desde=${agora}&ate=${agora}`);
  verifica('"a decorrer agora" com desde = ate = agora', titulos(r) === 'Começou ontem', titulos(r));
  r = await pedido('GET', `/events?desde=${daquiA(-48)}&ate=${daquiA(-25.5)}`);
  verifica('eventos passados com desde e ate', titulos(r) === 'Acabou', titulos(r));
  r = await pedido('GET', '/events?categoria=desporto');
  verifica('filtrar por categoria', titulos(r) === 'Torneio B', titulos(r));
  r = await pedido('GET', `/events?organizacao=${orgB._id}`);
  verifica('filtrar por organização', titulos(r) === 'Torneio B', titulos(r));
  r = await pedido('GET', '/events?categoria[$ne]=festas');
  verifica('injeção NoSQL na query -> 400', r.status === 400, r);
  r = await pedido('GET', '/events?organizacao[$ne]=x');
  verifica('injeção NoSQL no id -> 400', r.status === 400, r);
  r = await pedido('GET', '/events?desde=ontem');
  verifica('data inválida na query -> 400', r.status === 400, r);
  const pagina1 = await pedido('GET', '/events?limite=2');
  const pagina2 = await pedido('GET', '/events?limite=2&pagina=2');
  verifica('páginas sem repetir nem saltar eventos',
    titulos(pagina1) === 'Começou ontem,Festa de Natal' && pagina1.json.temMais === true &&
    titulos(pagina2) === 'Torneio B' && pagina2.json.temMais === false, [titulos(pagina1), titulos(pagina2)]);
  await Event.create({ ...evento({ titulo: 'Acabou antes', inicio: daquiA(-60), fim: daquiA(-58) }), organizacao: orgA._id });
  r = await pedido('GET', '/events?anteriores=true');
  verifica('anteriores: só os que já terminaram, do mais recente para o mais antigo',
    titulos(r) === 'Acabou,Acabou antes', titulos(r));
  r = await pedido('GET', `/events?anteriores=true&organizacao=${orgB._id}`);
  verifica('... e juntam-se ao filtro da organização', r.status === 200 && titulos(r) === '', titulos(r));
  r = await pedido('GET', '/events?anteriores=sim');
  verifica('anteriores com outro valor -> 400', r.status === 400, r);
  r = await pedido('GET', `/events?q=${encodeURIComponent('  COMECOU ')}`);
  verifica('pesquisar no título sem contar maiúsculas, acentos nem espaços', titulos(r) === 'Começou ontem', titulos(r));
  r = await pedido('GET', '/events?q=natal&categoria=desporto');
  verifica('... e junta-se aos outros filtros', r.status === 200 && titulos(r) === '', titulos(r));
  r = await pedido('GET', `/events?q=${encodeURIComponent('.*')}`);
  verifica('caracteres especiais procuram-se à letra (não apanham tudo)', r.status === 200 && titulos(r) === '', titulos(r));
  r = await pedido('GET', '/events?q[$ne]=x');
  verifica('injeção NoSQL na pesquisa -> 400', r.status === 400, r);
  r = await pedido('GET', `/events?q=${'a'.repeat(61)}`);
  verifica('pesquisa com mais de 60 caracteres -> 400', r.status === 400, r);
  r = await pedido('GET', '/events?limite=abc&pagina=99999999999999999999');
  verifica('números absurdos na query não dão erro no servidor', r.status === 200 && titulos(r) === '', r);

  console.log('\nSeguir e "Vou"');
  const seguir = (quem, org) => pedido('PUT', `/organizations/${org._id}/follow`, { token: quem.token });
  const marcar = (quem, ev, tipo) => pedido('PUT', `/events/${ev._id}/attendance`, { token: quem.token, corpo: { tipo } });
  r = await pedido('GET', '/feed', { token: ana.token });
  verifica('feed vazio para quem não segue ninguém', r.status === 200 && titulos(r) === '' && r.json.temMais === false, r);
  r = await seguir(ana, orgA);
  verifica('seguir -> aSeguir e 1 seguidor', r.json.aSeguir === true && r.json.seguidores === 1, r);
  const repetidos = await Promise.all(Array.from({ length: 10 }, () => seguir(ana, orgA)));
  verifica('seguir 10 vezes ao mesmo tempo -> sempre 200 e 1 só registo',
    repetidos.every((x) => x.status === 200) && (await Follow.countDocuments()) === 1, repetidos.map((x) => x.status));
  r = await pedido('GET', `/organizations/${orgA._id}`, { token: ana.token });
  verifica('a página da organização diz que a Ana a segue', r.json.aSeguir === true && r.json.seguidores === 1, r);
  r = await pedido('GET', `/organizations/${orgA._id}`);
  verifica('... e a um visitante diz que não', r.json.aSeguir === false && r.json.seguidores === 1, r);
  r = await pedido('GET', '/users/me/follows', { token: ana.token });
  verifica('lista das organizações que a Ana segue', r.json.length === 1 && r.json[0]._id === orgA._id, r);
  r = await pedido('GET', '/feed', { token: ana.token });
  verifica('o feed só mostra organizações seguidas, do mais recente para o mais antigo',
    titulos(r) === 'Começou ontem,Festa de Natal', titulos(r));
  const feed1 = await pedido('GET', '/feed?limite=1', { token: ana.token });
  const feed2 = await pedido('GET', `/feed?limite=1&antes=${feed1.json.eventos[0].createdAt}`, { token: ana.token });
  verifica('carregar mais no feed, com "antes"',
    feed1.json.temMais === true && titulos(feed2) === 'Festa de Natal' && feed2.json.temMais === false, [titulos(feed1), titulos(feed2)]);
  r = await pedido('GET', '/feed', { token: contaA.token });
  verifica('o feed é só para estudantes -> 403', r.status === 403, r);

  await marcar(ana, festa, 'vou');
  r = await marcar(rui, festa, 'vou');
  verifica('dois utilizadores com "Vou" -> contador 2', r.json.contagens.vou === 2, r);
  r = await marcar(rui, festa, 'vou');
  verifica('o mesmo utilizador outra vez -> continua 2', r.json.contagens.vou === 2, r);
  const marcas = await Promise.all(Array.from({ length: 10 }, () => marcar(rui, torneio, 'interesse')));
  verifica('marcar 10 vezes ao mesmo tempo -> sempre 200 e 1 só registo',
    marcas.every((x) => x.status === 200) && (await Attendance.countDocuments({ evento: torneio._id })) === 1, marcas.map((x) => x.status));
  r = await marcar(rui, festa, 'interesse');
  verifica('mudar de "Vou" para "Tenho interesse" passa de um contador para o outro',
    r.json.contagens.vou === 1 && r.json.contagens.interesse === 1 && r.json.minhaPresenca === 'interesse', r);
  r = await marcar(ana, festa, undefined);
  verifica('marcar sem tipo -> 400', r.status === 400 && 'tipo' in r.json.detalhes, r);
  r = await marcar(contaA, festa, 'vou');
  verifica('uma organização não marca "Vou" -> 403', r.status === 403, r);
  r = await pedido('GET', `/events/${festa._id}`, { token: ana.token });
  verifica('o detalhe mostra a marcação da Ana', r.json.minhaPresenca === 'vou' && r.json.contagens.vou === 1, r);
  r = await pedido('GET', `/events/${festa._id}`, { token: 'token.estragado.qualquer' });
  verifica('token inválido numa página pública -> abre como visitante', r.status === 200 && r.json.minhaPresenca === null, r);
  r = await pedido('GET', '/users/me/attendances', { token: rui.token });
  verifica('a agenda do Rui, por data',
    r.json.map((x) => `${x.evento.titulo}:${x.tipo}`).join() === 'Festa de Natal:interesse,Torneio B:interesse', r);
  r = await pedido('DELETE', `/events/${torneio._id}/attendance`, { token: rui.token });
  verifica('tirar a marcação', r.status === 200 && r.json.minhaPresenca === null && r.json.contagens.interesse === 0, r);
  const acabado = await Event.findOne({ titulo: 'Acabou' });
  r = await marcar(ana, acabado, 'vou');
  verifica('marcar um evento que já terminou -> 409', r.status === 409, r);
  // Pela API não dá para marcar um evento que já acabou: cria-se na base.
  const marcaAntiga = await Attendance.create({ utilizador: ana.id, evento: acabado._id, tipo: 'vou' });
  r = await pedido('GET', '/users/me/attendances?anteriores=true', { token: ana.token });
  verifica('os eventos marcados que já terminaram, à parte',
    r.status === 200 && r.json.map((x) => `${x.evento.titulo}:${x.tipo}`).join() === 'Acabou:vou', r);
  r = await pedido('GET', '/users/me/attendances', { token: ana.token });
  verifica('... e não aparecem na agenda normal', !r.json.some((x) => x.evento.titulo === 'Acabou'), r);
  await marcaAntiga.deleteOne();

  console.log('\nTempo real');
  r = await ligar(undefined);
  verifica('ligação sem token -> recusada', !r.ligado && /Sessão inválida/.test(r.erro), r.erro);
  r = await ligar('token.estragado.qualquer');
  verifica('ligação com token inválido -> recusada', !r.ligado, r.erro);

  // A Ana segue a organização A; o Rui não segue ninguém.
  const sAna = await ligar(ana.token);
  const sRui = await ligar(rui.token);
  const recebeu = (cliente, nome) => cliente.recebidos.filter((m) => m.nome === nome);
  const limpar = () => { sAna.recebidos.length = 0; sRui.recebidos.length = 0; };
  await Notification.deleteMany({});

  const inicio = Date.now();
  r = await publicar(contaA, { titulo: 'Concerto' });
  const concerto = r.json;
  await espera(500);
  const [novo] = recebeu(sAna, 'event:new');
  verifica(`quem segue recebe event:new em menos de 2 s (${novo ? novo.hora - inicio : '?'} ms)`, novo && novo.hora - inicio < 2000);
  verifica('... com o mesmo formato da API', JSON.stringify(novo?.dados) === JSON.stringify(concerto), novo?.dados);
  verifica('... e a notificação "evento_novo"',
    recebeu(sAna, 'notification:new').map((m) => m.dados.texto).join() === 'Núcleo A publicou: Concerto', sAna.recebidos);
  verifica('quem não segue não recebe nada', sRui.recebidos.length === 0, sRui.recebidos);
  limpar();
  await publicar(contaB, { titulo: 'Sem seguidores' });
  await espera(500);
  verifica('evento de uma organização sem seguidores não chega a ninguém',
    sAna.recebidos.length === 0 && sRui.recebidos.length === 0, [sAna.recebidos, sRui.recebidos]);

  console.log('\nAlterações e cancelamentos');
  // A Ana segue e marcou; o Rui só marcou.
  await marcar(ana, concerto, 'vou');
  await marcar(rui, concerto, 'interesse');
  limpar();
  const editar = (dados) => pedido('PATCH', `/events/${concerto._id}`, { token: contaA.token, corpo: dados });
  await editar({ titulo: 'Concerto acústico', inicio: concerto.inicio, fim: concerto.fim, local: concerto.local });
  await espera(300);
  verifica('mudar só o título não avisa ninguém', sAna.recebidos.length === 0 && sRui.recebidos.length === 0, sAna.recebidos);
  await editar({ local: 'Cantina da ESTG' });
  await espera(300);
  const textoAlterado = recebeu(sRui, 'notification:new')[0]?.dados;
  verifica('mudar o local avisa quem marcou', textoAlterado?.tipo === 'evento_alterado' && recebeu(sAna, 'notification:new').length === 1, sRui.recebidos);
  console.log(`       "${textoAlterado?.texto}"`);
  limpar();
  const cancelar = (motivoCancelamento) =>
    pedido('POST', `/events/${concerto._id}/cancel`, { token: contaA.token, corpo: { motivoCancelamento } });
  r = await cancelar(undefined);
  verifica('cancelar sem motivo -> 400', r.status === 400 && 'motivoCancelamento' in r.json.detalhes, r);
  r = await cancelar('A banda adoeceu. '.repeat(25));
  verifica('cancelar -> 200 com o motivo', r.status === 200 && r.json.estado === 'cancelado', r);
  await espera(300);
  const [avisoAna, ...repetidosAna] = recebeu(sAna, 'notification:new');
  verifica('quem segue e marcou recebe um só aviso', avisoAna?.dados.tipo === 'evento_cancelado' && repetidosAna.length === 0, sAna.recebidos);
  verifica('quem só marcou também recebe', recebeu(sRui, 'notification:new').length === 1, sRui.recebidos);
  verifica('um motivo comprido é cortado na notificação (300)', avisoAna?.dados.texto.length === 300, avisoAna?.dados.texto);
  r = await cancelar('outra vez');
  verifica('cancelar duas vezes -> 409', r.status === 409, r);
  r = await editar({ local: 'Outro' });
  verifica('editar um evento cancelado -> 409', r.status === 409, r);
  r = await marcar(ana, concerto, 'vou');
  verifica('marcar um evento cancelado -> 409', r.status === 409, r);
  r = await pedido('GET', '/events?estado=cancelado');
  verifica('o estudante vê o evento como cancelado, com o motivo',
    titulos(r) === 'Concerto acústico' && r.json.eventos[0].motivoCancelamento.startsWith('A banda'), r);
  const guardadas = await Notification.find({ destinatario: ana.id }).populate('referencia');
  verifica('as notificações ficam guardadas e apontam para o evento',
    guardadas.length === 3 && guardadas.every((n) => n.referencia?.titulo === 'Concerto acústico'), guardadas.length);

  console.log('\nNotificações');
  const notificacoes = async (quem, query = '') => (await pedido('GET', `/notifications${query}`, { token: quem.token })).json;
  const marcarLida = (quem, n) => pedido('PATCH', `/notifications/${n._id}/read`, { token: quem.token });
  const tipos = (resposta) => resposta.notificacoes.map((n) => n.tipo).join();

  r = await pedido('GET', '/notifications');
  verifica('ver as notificações sem token -> 401', r.status === 401, r);
  const daAna = await notificacoes(ana);
  verifica('cada um vê as suas, da mais recente para a mais antiga, e quantas estão por ler',
    tipos(daAna) === 'evento_cancelado,evento_alterado,evento_novo' && daAna.naoLidas === 3 && daAna.temMais === false, daAna);
  const n1 = await notificacoes(ana, '?limite=2');
  const n2 = await notificacoes(ana, `?limite=2&antes=${n1.notificacoes[1].createdAt}`);
  verifica('carregar mais com "antes"; o número conta sempre todas',
    tipos(n1) === 'evento_cancelado,evento_alterado' && n1.temMais === true && n1.naoLidas === 3 &&
    tipos(n2) === 'evento_novo' && n2.temMais === false && n2.naoLidas === 3, [n1, n2]);
  r = await marcarLida(rui, daAna.notificacoes[0]);
  verifica('marcar a de outra pessoa -> 404, e continua por ler', r.status === 404 && (await notificacoes(ana)).naoLidas === 3, r);
  r = await marcarLida(ana, daAna.notificacoes[0]);
  verifica('marcar como lida -> 200, e o número desce', r.json.lida === true && (await notificacoes(ana)).naoLidas === 2, r);
  r = await marcarLida(ana, daAna.notificacoes[0]);
  verifica('marcar outra vez dá o mesmo resultado', r.status === 200 && (await notificacoes(ana)).naoLidas === 2, r);
  r = await marcarLida(ana, { _id: 'abc' });
  verifica('id mal formado -> 400', r.status === 400, r);
  r = await pedido('PATCH', '/notifications/read-all', { token: ana.token });
  verifica('marcar todas -> só as da Ana; as do Rui ficam por ler',
    r.json.atualizadas === 2 && (await notificacoes(ana)).naoLidas === 0 && (await notificacoes(rui)).naoLidas === 2, r);

  console.log('\nAvisos');
  const avisar = (quem, corpo) => pedido('POST', '/announcements', { token: quem.token, corpo });
  const avisos = async (query = '') => (await pedido('GET', `/announcements${query}`)).json;
  const inicios = (resposta) => resposta.avisos.map((a) => a.texto.split(' ')[0]).join(); // a primeira palavra de cada um

  r = await pedido('POST', '/announcements', { corpo: { texto: 'Olá' } });
  verifica('enviar um aviso sem token -> 401', r.status === 401, r);
  r = await avisar(ana, { texto: 'Olá' });
  verifica('um estudante não envia avisos -> 403', r.status === 403, r);
  const contaC = await registar('ContaC', 'organizacao');
  await pedido('POST', '/organizations', { token: contaC.token, corpo: { nome: 'Núcleo C', tipo: 'nucleo' } });
  r = await avisar(contaC, { texto: 'Olá' });
  verifica('uma organização por validar também não -> 403', r.status === 403, r);
  r = await avisar(contaA, { texto: '   ' });
  verifica('aviso só com espaços -> 400', r.status === 400 && 'texto' in r.json.detalhes, r);
  r = await avisar(contaA, { texto: 'a'.repeat(1001) });
  verifica('aviso com mais de 1000 caracteres -> 400', r.status === 400 && 'texto' in r.json.detalhes, r);
  r = await avisar(contaA, { texto: 'Olá', evento: torneio._id });
  verifica('aviso sobre um evento de outra organização -> 403', r.status === 403, r);
  r = await avisar(contaA, { texto: 'Olá', evento: new mongoose.Types.ObjectId() });
  verifica('aviso sobre um evento que não existe -> 404', r.status === 404, r);
  r = await avisar(contaA, { texto: 'Olá', evento: { $ne: null } });
  verifica('injeção NoSQL no evento -> 400', r.status === 400 && 'evento' in r.json.detalhes, r);
  verifica('nenhum destes pedidos criou um aviso', inicios(await avisos()) === '', await avisos());

  // A Ana segue a organização A e marcou a festa. O Rui só marcou a festa.
  limpar();
  const partida = Date.now();
  r = await avisar(contaA, { texto: 'Abriram as inscrições para a direção.', organizacao: orgB._id });
  verifica('aviso geral -> 201, com a organização do token e não a do corpo',
    r.status === 201 && r.json.organizacao.nome === 'Núcleo A' && r.json.evento === null, r);
  await espera(300);
  const [chegou] = recebeu(sAna, 'notification:new');
  verifica(`quem segue recebe-o em menos de 2 s (${chegou ? chegou.hora - partida : '?'} ms)`,
    chegou && chegou.hora - partida < 2000 && chegou.dados.texto === 'Núcleo A: Abriram as inscrições para a direção.', sAna.recebidos);
  verifica('quem não segue não recebe nada', sRui.recebidos.length === 0, sRui.recebidos);
  limpar();
  const comprido = `Mudámos para a cantina. ${'Tragam casaco. '.repeat(40)}`.trim();
  await avisar(contaA, { texto: comprido, evento: festa._id });
  await espera(300);
  verifica('aviso sobre um evento: quem segue e marcou recebe um só, e quem só marcou também recebe',
    recebeu(sAna, 'notification:new').length === 1 && recebeu(sRui, 'notification:new').length === 1, [sAna.recebidos, sRui.recebidos]);
  const doRui = recebeu(sRui, 'notification:new')[0]?.dados;
  verifica('a notificação diz qual é o evento e corta um texto comprido (300)',
    doRui?.texto.startsWith('Núcleo A, sobre "Festa de Natal": Mudámos') && doRui.texto.length === 300, doRui);
  r = await pedido('GET', `/announcements/${doRui?.referencia}`);
  verifica('... e leva ao aviso, com o texto completo',
    r.json.texto === comprido && r.json.evento?.titulo === 'Festa de Natal', r);
  verifica('o número de não lidas da Ana subiu para 2', (await notificacoes(ana)).naoLidas === 2, await notificacoes(ana));

  await avisar(contaB, { texto: 'Inscrições até sexta.', evento: torneio._id });
  const primeiros = await avisos('?limite=2');
  const ultimos = await avisos(`?limite=2&antes=${primeiros.avisos[1].createdAt}`);
  verifica('a lista é pública, do mais recente para o mais antigo, com "antes"',
    inicios(primeiros) === 'Inscrições,Mudámos' && primeiros.temMais === true &&
    inicios(ultimos) === 'Abriram' && ultimos.temMais === false, [primeiros, ultimos]);
  verifica('filtrar por organização e por evento',
    inicios(await avisos(`?organizacao=${orgA._id}`)) === 'Mudámos,Abriram' &&
    inicios(await avisos(`?evento=${torneio._id}`)) === 'Inscrições', await avisos());
  r = await pedido('GET', '/announcements?evento[$ne]=x');
  verifica('injeção NoSQL na query -> 400', r.status === 400, r);
  r = await pedido('GET', `/announcements/${new mongoose.Types.ObjectId()}`);
  verifica('aviso que não existe -> 404', r.status === 404, r);

  console.log('\nComentários');
  const comentar = (quem, ev, texto) =>
    pedido('POST', `/events/${ev._id}/comments`, { token: quem.token, corpo: { texto } });
  const ler = async (ev, query = '') => (await pedido('GET', `/events/${ev._id}/comments${query}`)).json;
  const textos = (lista) => lista.comentarios.map((c) => c.texto).join(' | ');
  const abrir = (cliente, ev) => cliente.socket.emitWithAck('event:join', ev._id);

  r = await pedido('POST', `/events/${festa._id}/comments`, { corpo: { texto: 'Olá' } });
  verifica('comentar sem token -> 401', r.status === 401, r);
  r = await comentar(ana, festa, '   ');
  verifica('comentário só com espaços -> 400', r.status === 400 && 'texto' in r.json.detalhes, r);
  r = await comentar(ana, festa, 'a'.repeat(501));
  verifica('comentário com mais de 500 caracteres -> 400', r.status === 400 && 'texto' in r.json.detalhes, r);
  r = await comentar(ana, { _id: new mongoose.Types.ObjectId() }, 'Olá');
  verifica('comentar um evento que não existe -> 404', r.status === 404, r);

  // A Ana tem a página da festa aberta e o Rui a do torneio.
  await abrir(sAna, festa);
  await abrir(sRui, torneio);
  limpar();
  const enviado = Date.now();
  r = await comentar(rui, festa, 'Há opção vegetariana?');
  const pergunta = r.json;
  verifica('comentar -> 201, com o nome e o papel do autor e sem o email',
    r.status === 201 && pergunta.autor.nome === 'Rui' && Object.keys(pergunta.autor).sort().join() === '_id,nome,papel', r);
  await espera(300);
  const [aoVivo] = recebeu(sAna, 'comment:new');
  verifica(`quem tem o evento aberto recebe o comentário em menos de 2 s (${aoVivo ? aoVivo.hora - enviado : '?'} ms)`,
    aoVivo && aoVivo.hora - enviado < 2000);
  verifica('... com o mesmo formato da API', JSON.stringify(aoVivo?.dados) === JSON.stringify(pergunta), aoVivo?.dados);
  verifica('quem tem outro evento aberto não recebe nada', sRui.recebidos.length === 0, sRui.recebidos);

  const resposta = (await comentar(contaA, festa, 'Há, avisa à entrada.')).json;
  const boa = (await comentar(ana, festa, 'Boa!')).json;
  await comentar(ana, torneio, 'Noutro evento');
  let lista = await ler(festa);
  verifica('a lista é pública, só deste evento e do mais antigo para o mais recente',
    textos(lista) === 'Há opção vegetariana? | Há, avisa à entrada. | Boa!' && lista.temMais === false, lista);
  lista = await ler(festa, '?limite=2');
  const anteriores = await ler(festa, `?limite=2&antes=${lista.comentarios[0].createdAt}`);
  verifica('com limite vêm os últimos, e "antes" traz os anteriores',
    textos(lista) === 'Há, avisa à entrada. | Boa!' && lista.temMais === true &&
    textos(anteriores) === 'Há opção vegetariana?' && anteriores.temMais === false, [textos(lista), textos(anteriores)]);

  const apagar = (quem, comentario) => pedido('DELETE', `/comments/${comentario._id}`, { token: quem.token });
  r = await pedido('DELETE', `/comments/${boa._id}`);
  verifica('apagar sem token -> 401', r.status === 401, r);
  r = await apagar(rui, boa);
  verifica('apagar o comentário de outra pessoa -> 403', r.status === 403, r);
  r = await apagar(contaB, boa);
  verifica('outra organização também não pode -> 403', r.status === 403, r);
  limpar();
  r = await apagar(rui, pergunta);
  await espera(300);
  verifica('o autor apaga o seu -> 204', r.status === 204, r);
  verifica('... e desaparece de quem tem o evento aberto',
    JSON.stringify(recebeu(sAna, 'comment:deleted')[0]?.dados) === JSON.stringify({ _id: pergunta._id, evento: festa._id }), sAna.recebidos);
  r = await apagar(contaA, boa);
  verifica('a organização apaga comentários nos seus eventos -> 204', r.status === 204, r);
  r = await apagar(admin, resposta);
  verifica('o admin apaga qualquer um -> 204', r.status === 204, r);
  r = await apagar(admin, resposta);
  verifica('apagar outra vez -> 404', r.status === 404, r);
  verifica('a lista ficou vazia', textos(await ler(festa)) === '', await ler(festa));

  // A Ana passa da página da festa para a do torneio.
  sAna.socket.emit('event:leave', festa._id);
  await abrir(sAna, torneio);
  limpar();
  await comentar(rui, festa, 'Ainda há lugares?');
  await espera(300);
  verifica('quem sai da página deixa de receber os comentários', sAna.recebidos.length === 0, sAna.recebidos);

  // A Ana continua com o torneio aberto e o Rui marca e desmarca "Tenho interesse".
  limpar();
  r = await marcar(rui, torneio, 'interesse');
  await espera(300);
  verifica('marcar "Tenho interesse" chega ao vivo a quem tem o evento aberto, com as contagens novas',
    JSON.stringify(recebeu(sAna, 'attendance:update')[0]?.dados) ===
      JSON.stringify({ evento: torneio._id, contagens: r.json.contagens }), sAna.recebidos);
  limpar();
  r = await pedido('DELETE', `/events/${torneio._id}/attendance`, { token: rui.token });
  await espera(300);
  verifica('... e desmarcar também',
    JSON.stringify(recebeu(sAna, 'attendance:update')[0]?.dados) ===
      JSON.stringify({ evento: torneio._id, contagens: r.json.contagens }), sAna.recebidos);
  for (const estranho of [null, 5, ['x'], { toString: 1 }]) {
    sRui.socket.emit('event:join', estranho);
    sRui.socket.emit('event:leave', estranho);
  }
  await espera(300);
  r = await pedido('GET', '/health');
  verifica('um id estranho no event:join não deita o servidor abaixo', r.json?.ok === true && sRui.socket.connected, r);

  console.log('\nOrganização rejeitada depois de validada');
  const doA = (resposta) => (resposta.json.eventos || []).filter((e) => e.organizacao._id === orgA._id).length;
  verifica('antes: os eventos dela estão na agenda e no feed',
    doA(await pedido('GET', '/events')) > 0 && doA(await pedido('GET', '/feed', { token: ana.token })) > 0);
  const doEventoA = (await pedido('GET', `/events?organizacao=${orgA._id}`)).json.eventos[0];
  r = await validar(orgA._id, 'rejeitada', admin);
  verifica('o admin rejeita-a', r.json?.estadoValidacao === 'rejeitada', r);
  verifica('os eventos dela saem da agenda', doA(await pedido('GET', '/events')) === 0);
  verifica('... e do feed de quem a segue', doA(await pedido('GET', '/feed', { token: ana.token })) === 0);
  r = await pedido('GET', `/events/${doEventoA._id}`);
  verifica('a página de um evento dela dá 404', r.status === 404, r);
  verifica('a própria organização continua a vê-los',
    doA(await pedido('GET', `/events?organizacao=${orgA._id}`, { token: contaA.token })) > 0
      && (await pedido('GET', `/events/${doEventoA._id}`, { token: contaA.token })).status === 200);
  verifica('o admin também', doA(await pedido('GET', '/events', { token: admin.token })) > 0);
  r = await validar(orgA._id, 'validada', admin);
  verifica('validada outra vez, voltam a aparecer', doA(await pedido('GET', '/events')) > 0, r);

  console.log('\nImagens');
  // O servidor reconhece o tipo pelos primeiros bytes (a assinatura), por isso
  // basta a assinatura seguida de bytes ao acaso.
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(3000)]);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), crypto.randomBytes(500)]);
  r = await enviarImagem(null, jpeg);
  verifica('enviar sem sessão -> 401', r.status === 401, r);
  r = await enviarImagem(ana, jpeg);
  const fotoAna = r.json?.url;
  verifica('o estudante também envia imagens (fotografia de perfil) -> 201', r.status === 201 && Boolean(fotoAna), r);
  r = await enviarImagem(contaA, jpeg);
  const foto = r.json?.url;
  verifica('organização envia um JPEG -> 201 com o caminho',
    r.status === 201 && /^\/api\/v1\/images\/[0-9a-f]{24}$/.test(foto), r);

  let res = await fetch(url + foto);
  const devolvida = Buffer.from(await res.arrayBuffer());
  verifica('qualquer pessoa a vê, com os mesmos bytes e o tipo certo',
    res.status === 200 && devolvida.equals(jpeg) && res.headers.get('content-type') === 'image/jpeg');
  verifica('... com cache longa e sem o browser adivinhar o tipo',
    /immutable/.test(res.headers.get('cache-control')) && res.headers.get('x-content-type-options') === 'nosniff');
  r = await enviarImagem(contaA, png, 'image/jpeg');
  res = await fetch(url + r.json?.url);
  verifica('o tipo vem dos bytes e não do cabeçalho: um PNG enviado como JPEG sai como PNG',
    r.status === 201 && res.headers.get('content-type') === 'image/png', r);

  r = await enviarImagem(contaA, Buffer.from('<html><script>alert(1)</script></html>'));
  verifica('HTML com o cabeçalho de um JPEG -> 400', r.status === 400 && /JPEG, PNG ou WebP/.test(r.json?.erro), r);
  r = await enviarImagem(contaA, Buffer.from('GIF89a, uma imagem animada'), 'image/gif');
  verifica('outro tipo de imagem (GIF) -> 400', r.status === 400, r);
  r = await pedido('POST', '/images', { token: contaA.token, corpo: { url: 'https://exemplo.pt/a.png' } });
  verifica('JSON em vez da imagem -> 400', r.status === 400, r);
  r = await enviarImagem(contaA, Buffer.alloc(0));
  verifica('corpo vazio -> 400', r.status === 400, r);
  r = await enviarImagem(contaA, Buffer.concat([jpeg, Buffer.alloc(1024 * 1024)]));
  verifica('mais de 1 MB -> 413', r.status === 413 && r.json?.erro === 'A imagem tem mais de 1 MB.', r);
  r = await publicar(contaA, { descricao: 'a'.repeat(200 * 1024) });
  verifica('JSON com mais de 100 KB -> 413 (antes dava 500)', r.status === 413 && r.json?.erro === 'O pedido é demasiado grande.', r);
  r = await pedido('GET', '/health');
  verifica('... e o servidor continua de pé', r.json?.ok === true, r);
  r = await pedido('GET', `/images/${new mongoose.Types.ObjectId()}`);
  verifica('imagem que não existe -> 404', r.status === 404, r);
  r = await pedido('GET', '/images/abc');
  verifica('id mal formado -> 400', r.status === 400, r);

  r = await publicar(contaA, { titulo: 'Com fotografia', imagem: foto });
  const comFoto = r.json;
  verifica('publicar um evento com a imagem enviada', r.status === 201 && comFoto.imagem === foto, r);
  r = await pedido('PATCH', `/organizations/${orgA._id}`, { token: contaA.token, corpo: { logotipo: foto } });
  verifica('... e usá-la como logótipo', r.status === 200 && r.json.logotipo === foto, r);
  const errados = ['/api/v1/images/abc', `${foto}/../../users/me`, `${foto} `.repeat(2), 'http://exemplo.pt/a.jpg', 'javascript:alert(1)'];
  const respostas = await Promise.all(errados.map((imagem) =>
    pedido('PATCH', `/events/${comFoto._id}`, { token: contaA.token, corpo: { imagem } })));
  verifica('outros caminhos e links sem https -> 400',
    respostas.every((resposta) => resposta.status === 400 && 'imagem' in resposta.json.detalhes), respostas.map((x) => x.json));
  r = await pedido('PATCH', `/events/${comFoto._id}`, { token: contaA.token, corpo: { imagem: '' } });
  verifica('tirar a imagem do evento', r.status === 200 && !r.json.imagem, r);

  // Em vez de enviar 30 imagens pela API, criam-se na base.
  await Image.insertMany(Array.from({ length: 30 }, () => ({ dados: png, tipo: 'image/png', dono: contaB.id })));
  r = await enviarImagem(contaB, jpeg);
  verifica('mais de 30 imagens em 24 horas -> 429', r.status === 429, r);
  r = await enviarImagem(contaA, jpeg);
  verifica('... e o limite é de cada conta', r.status === 201, r);

  console.log('\nPerfil');
  r = await pedido('PATCH', '/users/me', { corpo: { nome: 'Sem sessão' } });
  verifica('mudar o perfil sem sessão -> 401', r.status === 401, r);
  r = await pedido('PATCH', '/users/me', { token: ana.token, corpo: { nome: 'Ana Silva', foto: fotoAna } });
  verifica('mudar o nome e a fotografia', r.status === 200 && r.json.nome === 'Ana Silva' && r.json.foto === fotoAna, r);
  r = await pedido('PATCH', '/users/me', { token: ana.token, corpo: { papel: 'admin', email: 'outro@teste.ipvc.pt', passwordHash: 'x' } });
  verifica('o papel, o email e o hash não mudam por aqui',
    r.status === 200 && r.json.papel === 'estudante' && r.json.email === 'ana@teste.ipvc.pt' && !('passwordHash' in r.json), r);
  r = await pedido('PATCH', '/users/me', { token: ana.token, corpo: { nome: 'A', foto: 'javascript:alert(1)' } });
  verifica('nome curto e fotografia inválida -> 400 com os dois erros',
    r.status === 400 && 'nome' in r.json.detalhes && 'foto' in r.json.detalhes, r);
  r = await pedido('GET', '/users/me', { token: ana.token });
  verifica('... e nada mudou', r.json.nome === 'Ana Silva' && r.json.foto === fotoAna, r);
  r = await pedido('POST', `/events/${comFoto._id}/comments`, { token: ana.token, corpo: { texto: 'Com fotografia!' } });
  verifica('o comentário traz a fotografia do autor (e não o email)',
    r.status === 201 && r.json.autor.foto === fotoAna && !('email' in r.json.autor), r);
  r = await pedido('PATCH', '/users/me', { token: ana.token, corpo: { foto: '' } });
  verifica('tirar a fotografia', r.status === 200 && !r.json.foto, r);

  const login = (pass) => pedido('POST', '/auth/login', { corpo: { email: 'ana@teste.ipvc.pt', password: pass } });
  const novaPassword = crypto.randomBytes(12).toString('hex');
  r = await pedido('PATCH', '/users/me/password', { token: ana.token, corpo: { atual: 'errada-errada', nova: novaPassword } });
  verifica('mudar a palavra-passe com a atual errada -> 400 (e não 401)', r.status === 400 && 'atual' in r.json.detalhes, r);
  r = await pedido('PATCH', '/users/me/password', { token: ana.token, corpo: { atual: { $ne: null }, nova: novaPassword } });
  verifica('... com um objeto em vez da atual -> 400', r.status === 400, r);
  r = await pedido('PATCH', '/users/me/password', { token: ana.token, corpo: { atual: password, nova: 'curta' } });
  verifica('... com uma nova curta -> 400', r.status === 400 && 'nova' in r.json.detalhes, r);
  r = await pedido('PATCH', '/users/me/password', { token: ana.token, corpo: { atual: password, nova: novaPassword } });
  verifica('... com a atual certa -> 204', r.status === 204, r);
  verifica('... a antiga deixa de entrar e a nova entra',
    (await login(password)).status === 401 && (await login(novaPassword)).status === 200);
  r = await pedido('GET', '/users/me', { token: ana.token });
  verifica('... e a sessão aberta continua a funcionar', r.status === 200, r);

  console.log('\nQuem vai');
  const quem = (conta) => pedido('GET', `/events/${comFoto._id}/attendees`, { token: conta?.token });
  r = await quem(null);
  verifica('ver quem vai sem sessão -> 401', r.status === 401, r);
  r = await quem(ana);
  verifica('ninguém marcou: as duas listas vazias', r.status === 200 && r.json.vou.length === 0 && r.json.interesse.length === 0, r);
  await pedido('PUT', `/events/${comFoto._id}/attendance`, { token: rui.token, corpo: { tipo: 'vou' } });
  await pedido('PUT', `/events/${comFoto._id}/attendance`, { token: ana.token, corpo: { tipo: 'vou' } });
  r = await quem(contaA);
  verifica('duas pessoas vão, pela ordem em que marcaram', r.json.vou.map((p) => p.nome).join() === 'Rui,Ana Silva', r);
  verifica('... só com o _id, o nome e a fotografia (sem email nem papel)',
    r.json.vou.every((p) => Object.keys(p).every((k) => ['_id', 'nome', 'foto'].includes(k))), r.json.vou);
  await pedido('PUT', `/events/${comFoto._id}/attendance`, { token: ana.token, corpo: { tipo: 'interesse' } });
  r = await quem(rui);
  verifica('a Ana muda para interesse: passa para a outra lista',
    r.json.vou.map((p) => p.nome).join() === 'Rui' && r.json.interesse.map((p) => p.nome).join() === 'Ana Silva', r);
  await pedido('DELETE', `/events/${comFoto._id}/attendance`, { token: ana.token });
  r = await quem(rui);
  verifica('... e desmarca: sai da lista', r.json.interesse.length === 0, r);
  r = await pedido('GET', `/events/${new mongoose.Types.ObjectId()}/attendees`, { token: ana.token });
  verifica('evento que não existe -> 404', r.status === 404, r);

  console.log('\nApagar um evento criado por engano');
  // A Ana ainda segue a organização A, por isso recebe a notificação de evento novo.
  const engano = (await publicar(contaA, { titulo: 'Criado por engano' })).json;
  const apagarEvento = (conta, ev) => pedido('DELETE', `/events/${ev._id}`, { token: conta?.token });
  const refs = async (quem) => (await notificacoes(quem, '?limite=50')).notificacoes.map((n) => String(n.referencia?._id ?? n.referencia));
  verifica('a Ana foi avisada do evento novo', (await refs(ana)).includes(engano._id));
  r = await apagarEvento(null, engano);
  verifica('apagar sem token -> 401', r.status === 401, r);
  r = await apagarEvento(ana, engano);
  verifica('apagar como estudante -> 403', r.status === 403, r);
  r = await apagarEvento(contaB, engano);
  verifica('apagar o evento de outra organização -> 403', r.status === 403, r);
  r = await apagarEvento(contaA, comFoto);
  verifica('com alguém que vai -> 409 (tem de cancelar)', r.status === 409, r);
  const comentado = (await publicar(contaA, { titulo: 'Com um comentário' })).json;
  await comentar(rui, comentado, 'Onde é?');
  r = await apagarEvento(contaA, comentado);
  verifica('com um comentário -> 409', r.status === 409, r);
  const comAviso = (await publicar(contaA, { titulo: 'Com um aviso' })).json;
  await pedido('POST', '/announcements', { token: contaA.token, corpo: { texto: 'Tragam água.', evento: comAviso._id } });
  r = await apagarEvento(contaA, comAviso);
  verifica('com um aviso -> 409', r.status === 409, r);
  r = await apagarEvento(contaA, engano);
  verifica('sem ninguém ligado -> 204', r.status === 204, r);
  r = await pedido('GET', `/events/${engano._id}`);
  verifica('... deixa de existir (404)', r.status === 404, r);
  verifica('... e sai das notificações da Ana', !(await refs(ana)).includes(engano._id));
  r = await apagarEvento(contaA, engano);
  verifica('apagar outra vez -> 404', r.status === 404, r);
  const cancelado = (await publicar(contaA, { titulo: 'Cancelado sem ninguém' })).json;
  await pedido('POST', `/events/${cancelado._id}/cancel`, { token: contaA.token, corpo: { motivoCancelamento: 'Engano.' } });
  r = await apagarEvento(contaA, cancelado);
  verifica('um cancelado sem ninguém também se apaga -> 204', r.status === 204, r);

  console.log('\nRegisto só com email do IPVC');
  const registo = (email) => pedido('POST', '/auth/register', { corpo: { nome: 'Nova', email, password } });
  r = await registo('nova@gmail.com');
  verifica('email de fora do IPVC -> 400 no campo email', r.status === 400 && /IPVC/.test(r.json.detalhes?.email), r);
  r = await registo('nova@ipvc.pt.com');
  verifica('... mesmo que tenha "ipvc.pt" no meio -> 400', r.status === 400, r);
  r = await registo('nova@estg.ipvc.pt');
  verifica('email de uma escola (@estg.ipvc.pt) -> 201', r.status === 201, r);

  console.log('\nConfirmar o email');
  emails = [];
  const rita = { email: 'rita@teste.ipvc.pt' };
  const entraCom = async (pass) => pedido('POST', '/auth/login', { corpo: { email: rita.email, password: pass } });
  const confirmar = (token) => pedido('POST', '/auth/confirm', { corpo: { token } });
  // Para pedir outro link sem esperar o minuto entre pedidos.
  const saltarMinuto = () => EmailToken.updateMany({}, { updatedAt: new Date(Date.now() - 61000) }, { timestamps: false });

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Rita', email: rita.email, password } });
  verifica('registo -> 201 sem sessão, à espera da confirmação', r.status === 201 && !r.json.token && r.json.email === rita.email, r);
  const link = emails[0]?.texto.match(/https?:\/\/\S+\/confirmar\?token=[\w-]+/)?.[0];
  verifica('... e envia um email com o link /confirmar', emails.length === 1 && emails[0].para === rita.email && Boolean(link), emails);
  const guardado = await EmailToken.findOne({ tipo: 'confirmar' });
  verifica('a base guarda só um hash do token', guardado && !JSON.stringify(guardado).includes(tokenPara(rita.email)), guardado);
  r = await entraCom(password);
  verifica('login antes de confirmar -> 403 com codigo email_por_confirmar', r.status === 403 && r.json.codigo === 'email_por_confirmar', r);
  r = await entraCom('errada-123');
  verifica('... mas com a palavra-passe errada continua 401 (não revela a conta)', r.status === 401, r);

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Rita 2', email: rita.email, password } });
  verifica('registar outra vez o mesmo email por confirmar -> 201 (substitui a conta)',
    r.status === 201 && (await User.countDocuments({ email: rita.email })) === 1, r);
  const primeiro = emails[0].texto.match(/token=([\w-]+)/)[1];
  r = await confirmar(primeiro);
  verifica('... e o link da primeira conta deixa de servir -> 400', r.status === 400, r);

  r = await pedido('POST', '/auth/confirm/resend', { corpo: { email: rita.email } });
  verifica('reenviar logo a seguir -> 204, mas não envia outro', r.status === 204 && emails.length === 2, emails.length);
  await saltarMinuto();
  r = await pedido('POST', '/auth/confirm/resend', { corpo: { email: ' RITA@teste.ipvc.pt ' } });
  verifica('passado um minuto, reenviar -> 204 e um email novo', r.status === 204 && emails.length === 3, emails.length);
  r = await pedido('POST', '/auth/confirm/resend', { corpo: { email: 'ana@teste.ipvc.pt' } });
  verifica('reenviar para uma conta já confirmada -> 204, sem enviar nada', r.status === 204 && emails.length === 3, emails.length);

  r = await confirmar({ $ne: null });
  verifica('injeção NoSQL no token -> 400', r.status === 400, r);
  r = await confirmar('token-inventado');
  verifica('token inventado -> 400', r.status === 400, r);
  const tokenRita = tokenPara(rita.email);
  r = await confirmar(tokenRita);
  verifica('link certo -> 200 com sessão iniciada', r.status === 200 && Boolean(r.json.token) && r.json.user.email === rita.email, r);
  rita.id = r.json.user._id;
  r = await confirmar(tokenRita);
  verifica('abrir o link outra vez -> 200 jaConfirmado, sem sessão', r.status === 200 && r.json.jaConfirmado === true && !r.json.token, r);
  r = await entraCom(password);
  verifica('depois de confirmar, o login -> 200', r.status === 200, r);
  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Rita 3', email: rita.email, password } });
  verifica('registar um email já confirmado -> 409', r.status === 409, r);

  console.log('\nRecuperar a palavra-passe');
  emails = [];
  const esqueci = (email) => pedido('POST', '/auth/password/forgot', { corpo: { email } });
  const repor = (corpo) => pedido('POST', '/auth/password/reset', { corpo });

  r = await esqueci('');
  verifica('sem email -> 400', r.status === 400, r);
  r = await esqueci('ninguem@teste.ipvc.pt');
  verifica('email sem conta -> 204, mas não envia nada', r.status === 204 && emails.length === 0, emails);
  r = await esqueci('  RITA@teste.ipvc.pt ');
  const tokenRepor = tokenPara(rita.email);
  verifica('com conta -> 204 e um email com o link /repor',
    r.status === 204 && emails.length === 1 && /\/repor\?token=/.test(emails[0].texto), emails);
  r = await esqueci(rita.email);
  verifica('pedir outra vez logo a seguir -> 204, mas não envia outro', r.status === 204 && emails.length === 1, emails.length);

  r = await confirmar(tokenRepor);
  verifica('o link de repor não serve para confirmar -> 400', r.status === 400, r);
  r = await repor({ token: 'token-inventado', nova: 'nova-pass-123' });
  verifica('token inventado -> 400', r.status === 400, r);
  r = await repor({ token: tokenRepor, nova: 'curta' });
  verifica('palavra-passe nova curta -> 400 no campo nova', r.status === 400 && 'nova' in r.json.detalhes, r);
  r = await repor({ token: { $ne: null }, nova: 'nova-pass-123' });
  verifica('injeção NoSQL no token -> 400', r.status === 400, r);
  r = await repor({ token: tokenRepor, nova: 'nova-pass-123' });
  verifica('link certo -> 200 com sessão iniciada', r.status === 200 && Boolean(r.json.token) && r.json.user.email === rita.email, r);
  verifica('... a nova entra e a antiga não', (await entraCom('nova-pass-123')).status === 200 && (await entraCom(password)).status === 401);
  r = await repor({ token: tokenRepor, nova: 'outra-pass-456' });
  verifica('o mesmo link não serve duas vezes -> 400', r.status === 400, r);

  await saltarMinuto();
  emails = [];
  await esqueci(rita.email);
  const segundo = tokenPara(rita.email);
  verifica('passado um minuto, pode pedir outro link', Boolean(segundo), emails);
  await EmailToken.updateOne({ utilizador: rita.id, tipo: 'repor' }, { expira: new Date(Date.now() - 1000) });
  r = await repor({ token: segundo, nova: 'outra-pass-456' });
  verifica('link expirado -> 400', r.status === 400, r);

  // Quem se registou e nunca confirmou também pode repor: o link prova que
  // recebe os emails, por isso a conta fica confirmada.
  emails = [];
  await pedido('POST', '/auth/register', { corpo: { nome: 'Tiago', email: 'tiago@teste.ipvc.pt', password } });
  await esqueci('tiago@teste.ipvc.pt');
  r = await repor({ token: tokenPara('tiago@teste.ipvc.pt'), nova: 'nova-pass-123' });
  verifica('repor a palavra-passe de uma conta por confirmar também a confirma',
    r.status === 200 && (await pedido('POST', '/auth/login', { corpo: { email: 'tiago@teste.ipvc.pt', password: 'nova-pass-123' } })).status === 200, r);

  await EmailToken.deleteMany({});
  setEmailTransport(async () => { throw new Error('serviço em baixo'); });
  r = await esqueci(rita.email);
  verifica('se o envio falhar -> 502, e pode tentar outra vez logo',
    r.status === 502 && (await EmailToken.countDocuments()) === 0, r);
  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Vera', email: 'vera@teste.ipvc.pt', password } });
  verifica('se o email do registo falhar -> 502 e a conta não fica criada',
    r.status === 502 && (await User.countDocuments({ email: 'vera@teste.ipvc.pt' })) === 0, r);
  setEmailTransport(guardaEmail);

  console.log('');
  r = await pedido('DELETE', `/organizations/${orgA._id}/follow`, { token: ana.token });
  verifica('deixar de seguir', r.json.aSeguir === false && r.json.seguidores === 0, r);
  r = await pedido('GET', '/feed', { token: ana.token });
  verifica('... e o feed fica vazio', titulos(r) === '', titulos(r));

  resumo();
}

main()
  .catch((err) => {
    console.error('O teste parou a meio:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.name === BASE_DE_TESTE) await mongoose.connection.dropDatabase();
    process.exit();
  });
