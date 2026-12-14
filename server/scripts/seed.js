// Preenche a base com contas, organizações e eventos de demonstração.
// Uso, dentro de server/:  npm run seed
//
// As credenciais vêm do .env (ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD) e
// nunca ficam no código. Os dados fictícios estão em seed-data.js.
//
// Pode correr-se várias vezes: o que já existe é atualizado em vez de
// duplicado. As datas dos eventos contam a partir do dia de hoje, por isso
// convém corrê-lo antes de cada sessão de testes.
// Atenção: usa a base do MONGODB_URI, que é a mesma do site público.
require('dotenv').config();

// O mesmo problema de DNS que está explicado no topo do src/index.js.
require('node:dns').setServers(['1.1.1.1', '8.8.8.8']);

const mongoose = require('mongoose');
const { User, Organization, Event, Follow, Attendance, Comment, Announcement, Notification } = require('../src/models');
const { notifyAnnouncement } = require('../src/services/notifications');
const { validatePassword, hashPassword } = require('../src/utils/password');
const dados = require('./seed-data');

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;

const HORA = 60 * 60 * 1000; // em milissegundos

// Procura um documento pelo "filtro" e atualiza-o; se não existir, cria-o.
// Usa save() e não um update, para correrem todas as validações do modelo.
async function guarda(Modelo, filtro, campos) {
  const doc = (await Modelo.findOne(filtro)) || new Modelo(filtro);
  const novo = doc.isNew;
  doc.set(campos);
  await doc.save();
  console.log(`${novo ? 'criado    ' : 'atualizado'} ${Modelo.modelName.padEnd(12)} ${doc.titulo || doc.email || doc.nome}`);
  return doc;
}

async function guardaConta({ nome, email }, papel, password) {
  const filtro = { email: email.trim().toLowerCase() };
  return guarda(User, filtro, { nome, papel, passwordHash: await hashPassword(password) });
}

// A hora é a do computador onde o seed corre.
function calculaInicio({ agora, dia, hora }) {
  const inicio = new Date();
  if (agora) {
    inicio.setHours(inicio.getHours() - 1, 0, 0, 0); // começou na hora anterior
  } else {
    const [horas, minutos] = hora.split(':').map(Number);
    inicio.setDate(inicio.getDate() + dia);
    inicio.setHours(horas, minutos, 0, 0);
  }
  return inicio;
}

async function main() {
  const faltam = ['MONGODB_URI', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'DEMO_PASSWORD'].filter((n) => !process.env[n]);
  if (faltam.length > 0) {
    throw new Error(`faltam variáveis no .env: ${faltam.join(', ')}`);
  }
  for (const nome of ['ADMIN_PASSWORD', 'DEMO_PASSWORD']) {
    const erro = validatePassword(process.env[nome]);
    if (erro) throw new Error(`${nome}: ${erro}`);
  }

  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  console.log(`A preencher a base "${mongoose.connection.name}"\n`);

  await guardaConta({ nome: 'Administração UNIPVC Circle', email: ADMIN_EMAIL }, 'admin', ADMIN_PASSWORD);

  // Guardamos os documentos pelo email, nome ou título, para os ligar entre si.
  const contas = {};
  for (const conta of dados.estudantes) {
    contas[conta.email] = await guardaConta(conta, 'estudante', DEMO_PASSWORD);
  }

  const organizacoes = {};
  for (const { conta, nome, tipo, descricao } of dados.organizacoes) {
    contas[conta.email] = await guardaConta(conta, 'organizacao', DEMO_PASSWORD);
    organizacoes[nome] = await guarda(Organization, { dono: contas[conta.email]._id }, {
      nome, tipo, descricao, estadoValidacao: 'validada',
    });
  }

  const eventos = {};
  for (const e of dados.eventos) {
    const inicio = calculaInicio(e);
    eventos[e.titulo] = await guarda(Event, { organizacao: organizacoes[e.organizacao]._id, titulo: e.titulo }, {
      categoria: e.categoria,
      descricao: e.descricao,
      inicio,
      fim: new Date(inicio.getTime() + e.duracao * HORA),
      local: e.local,
      imagem: e.imagem,
      // Repõe também o estado, caso alguém o tenha cancelado numa demonstração.
      estado: e.motivoCancelamento ? 'cancelado' : 'ativo',
      motivoCancelamento: e.motivoCancelamento,
    });
  }

  for (const { email, organizacao } of dados.seguidas) {
    const follow = { utilizador: contas[email]._id, organizacao: organizacoes[organizacao]._id };
    await Follow.updateOne(follow, {}, { upsert: true });
  }
  for (const { email, evento, tipo } of dados.marcacoes) {
    const marca = { utilizador: contas[email]._id, evento: eventos[evento]._id };
    await Attendance.updateOne(marca, { tipo }, { upsert: true });
  }
  // Um de cada vez: a ordem na página do evento é a ordem de criação.
  for (const { email, evento, texto } of dados.comentarios) {
    const comentario = { evento: eventos[evento]._id, autor: contas[email]._id, texto };
    await Comment.updateOne(comentario, {}, { upsert: true });
  }
  // As notificações são criadas pelo mesmo código da API. Se o aviso já existir,
  // ficam outra vez por ler, para a demonstração começar sempre igual.
  for (const { organizacao, evento, texto } of dados.avisos) {
    const aviso = { organizacao: organizacoes[organizacao]._id, evento: eventos[evento]?._id ?? null, texto };
    const existente = await Announcement.findOne(aviso);
    if (existente) {
      await Notification.updateMany({ referencia: existente._id }, { lida: false });
    } else {
      const novo = await Announcement.create(aviso);
      await notifyAnnouncement(await novo.populate(['organizacao', 'evento']));
    }
  }
  console.log('\nPronto. As contas de demonstração usam o DEMO_PASSWORD do .env.');
}

main()
  .catch((err) => {
    console.error('O seed falhou:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
