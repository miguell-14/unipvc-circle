const express = require('express');
const { Event, Attendance, Comment, Announcement, Notification } = require('../models');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const { requireOrganization, requireValidated } = require('../middleware/organization');
const { findEvent, findVisibleEvent, visibleOrganizations, assertOwner, formatEvent, listEvents } = require('../services/events');
const { notifyNewEvent, notifyChangedEvent, notifyCancelledEvent } = require('../services/notifications');
const { emitToEvent } = require('../realtime');
const { readOption, readDate, readId, readSearch, readLimit, readPage } = require('../utils/query');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const pick = require('../utils/pick');

const router = express.Router();

// O que a organização pode escrever num evento. A organização vem do token e o
// estado só muda no cancelamento, por isso não estão aqui.
const CAMPOS = ['titulo', 'descricao', 'categoria', 'inicio', 'fim', 'local', 'imagem'];

// As listas de opções vêm do modelo, para não as escrever duas vezes.
const CATEGORIAS = Event.schema.path('categoria').enumValues;
const ESTADOS = Event.schema.path('estado').enumValues;

// Um evento cancelado ou que já terminou fica como está: não se edita, não se
// cancela e não aceita "Vou".
function assertOpen(evento) {
  if (evento.estado === 'cancelado') throw new HttpError(409, 'Este evento foi cancelado.');
  if (evento.fim <= new Date()) throw new HttpError(409, 'Este evento já terminou.');
}

// Não se publica um evento que já acabou. A regra está aqui e não no modelo
// porque lá falhava sempre que se gravasse um evento antigo.
// O invalidate() junta este erro aos do modelo, e o save() devolve-os todos.
function rejectPastEnd(evento) {
  if (evento.fim && evento.isModified('fim') && evento.fim <= new Date()) {
    evento.invalidate('fim', 'O evento não pode terminar no passado.');
  }
}

// GET /api/v1/events?q=&categoria=&organizacao=&estado=&desde=&ate=&anteriores=&pagina=&limite=
// A agenda. Um evento entra se decorrer em algum momento entre "desde" e "ate":
// tem de acabar depois de "desde" e de começar antes de "ate". Sem "desde",
// conta a partir de agora, ou seja, só os que ainda não terminaram.
// "q" procura no título, sem contar maiúsculas nem acentos (ver readSearch).
// Com "anteriores=true" é ao contrário: só os que já terminaram, do mais
// recente para o mais antigo (a secção "Eventos anteriores").
router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { query } = req;
    const anteriores = readOption(query, 'anteriores', ['true']);
    const desde = readDate(query, 'desde');
    const agora = new Date();
    const filtro = anteriores
      ? { fim: desde ? { $lte: agora, $gt: desde } : { $lte: agora } }
      : { fim: { $gt: desde || agora } };

    const ate = readDate(query, 'ate');
    const categoria = readOption(query, 'categoria', CATEGORIAS);
    const estado = readOption(query, 'estado', ESTADOS);
    const organizacao = readId(query, 'organizacao');
    const pesquisa = readSearch(query, 'q');
    if (ate) filtro.inicio = { $lt: ate };
    if (pesquisa) filtro.titulo = pesquisa;
    if (categoria) filtro.categoria = categoria;
    if (estado) filtro.estado = estado;
    if (organizacao) filtro.organizacao = organizacao;
    // Só eventos de organizações que quem pede pode ver. Vai num $and para não
    // apagar o filtro "organizacao" de cima, que usa o mesmo campo.
    const permitidas = await visibleOrganizations(req.user);
    if (permitidas) filtro.$and = [{ organizacao: { $in: permitidas } }];

    const limite = readLimit(query);
    const lista = await listEvents(filtro, {
      // O _id desempata eventos que começam à mesma hora. Sem isso, a ordem
      // deles podia mudar entre páginas e um evento aparecia duas vezes.
      ordem: anteriores ? { inicio: -1, _id: -1 } : { inicio: 1, _id: 1 },
      saltar: (readPage(query) - 1) * limite,
      limite,
      user: req.user,
    });
    res.json(lista);
  })
);

// GET /api/v1/events/:id
router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const evento = await findVisibleEvent(req.params.id, req.user);
    res.json(await formatEvent(evento, req.user));
  })
);

// POST /api/v1/events
// Corpo: { titulo, descricao?, categoria, inicio, fim, local, imagem? }
router.post(
  '/',
  requireOrganization,
  requireValidated,
  asyncHandler(async (req, res) => {
    const evento = new Event({ ...pick(req.body, CAMPOS), organizacao: req.organizacao._id });
    rejectPastEnd(evento);
    await evento.save();

    const formatado = await formatEvent(evento, req.user);
    await notifyNewEvent(formatado);
    res.status(201).json(formatado);
  })
);

// PATCH /api/v1/events/:id
// Corpo: só os campos que mudam.
router.patch(
  '/:id',
  requireOrganization,
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    assertOwner(evento, req.organizacao);
    assertOpen(evento);

    evento.set(pick(req.body, CAMPOS));
    rejectPastEnd(evento);
    // Só a hora e o local mudam os planos de quem vai. Vê-se antes do save(),
    // porque depois de gravar o Mongoose já não sabe o que mudou.
    const mudouPlanos = ['inicio', 'fim', 'local'].some((campo) => evento.isModified(campo));
    await evento.save();

    const formatado = await formatEvent(evento, req.user);
    if (mudouPlanos) await notifyChangedEvent(formatado);
    res.json(formatado);
  })
);

// DELETE /api/v1/events/:id
// Para um evento criado por engano. Só se ainda não chegou a ninguém: sem
// "Vou" nem "Tenho interesse", sem comentários e sem avisos. A partir daí, o
// caminho é cancelar, para quem o marcou receber o motivo e o evento continuar
// visível como cancelado. Vale também para um evento já cancelado.
router.delete(
  '/:id',
  requireOrganization,
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    assertOwner(evento, req.organizacao);

    const filtro = { evento: evento._id };
    const [marcado, comentado, comAvisos] = await Promise.all([
      Attendance.exists(filtro), Comment.exists(filtro), Announcement.exists(filtro),
    ]);
    if (marcado || comentado || comAvisos) {
      throw new HttpError(409, 'Já há pessoas ligadas a este evento (marcações, comentários ou avisos). Cancela-o em vez de o apagar.');
    }

    // As notificações de "evento novo" (ou de cancelamento) dos seguidores
    // apontam para ele. Saem também, senão levavam a uma página que não existe.
    await Notification.deleteMany({ referencia: evento._id });
    await evento.deleteOne();
    res.status(204).end();
  })
);

// POST /api/v1/events/:id/cancel
// Corpo: { motivoCancelamento }. Sem motivo, o modelo recusa e dá 400.
router.post(
  '/:id/cancel',
  requireOrganization,
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    assertOwner(evento, req.organizacao);
    assertOpen(evento);

    evento.set({ estado: 'cancelado', motivoCancelamento: req.body.motivoCancelamento });
    await evento.save();

    const formatado = await formatEvent(evento, req.user);
    await notifyCancelledEvent(formatado);
    res.json(formatado);
  })
);

// Depois de marcar ou desmarcar: responde a quem tocou no botão com a sua
// marcação e as contagens novas, e envia as contagens ao vivo a quem tem a
// página do evento aberta (a mesma sala dos comentários). A marcação de cada
// pessoa não vai no aviso, porque é diferente para cada um.
async function answerAttendance(req, res, evento) {
  const { minhaPresenca, contagens } = await formatEvent(evento, req.user);
  emitToEvent(evento._id, 'attendance:update', { evento: String(evento._id), contagens });
  res.json({ minhaPresenca, contagens });
}

// PUT /api/v1/events/:id/attendance
// Corpo: { tipo }   'vou' ou 'interesse'
router.put(
  '/:id/attendance',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    assertOpen(evento);

    const marca = { utilizador: req.user.id, evento: evento._id };
    const { tipo } = req.body;
    // O updateOne não corre todas as validações do modelo (aceitava um pedido
    // sem tipo), por isso validamos primeiro com um documento que não se grava.
    await new Attendance({ ...marca, tipo }).validate();
    // upsert: se já houver registo muda-lhe o tipo, se não houver cria-o.
    await Attendance.updateOne(marca, { tipo }, { upsert: true });

    await answerAttendance(req, res, evento);
  })
);

// GET /api/v1/events/:id/attendees
// Quem marcou "Vou" e quem marcou "Tenho interesse": { vou: [...], interesse: [...] },
// cada pessoa com o _id, o nome e a fotografia (nunca o email), pela ordem em
// que marcou. Só com sessão: um visitante vê apenas os números.
router.get(
  '/:id/attendees',
  requireAuth,
  asyncHandler(async (req, res) => {
    // O mesmo 404 da página do evento, se o utilizador não o puder ver.
    const evento = await findVisibleEvent(req.params.id, req.user);
    const marcacoes = await Attendance.find({ evento: evento._id })
      .sort({ createdAt: 1 })
      .populate('utilizador', 'nome foto');

    const pessoas = { vou: [], interesse: [] };
    for (const { tipo, utilizador } of marcacoes) {
      // Uma conta apagada deixa a marcação sem utilizador: não se mostra.
      if (utilizador) pessoas[tipo].push(utilizador);
    }
    res.json(pessoas);
  })
);

// DELETE /api/v1/events/:id/attendance
// Também responde 200 se não houvesse nada marcado: o resultado é o mesmo.
router.delete(
  '/:id/attendance',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    await Attendance.deleteOne({ utilizador: req.user.id, evento: evento._id });

    await answerAttendance(req, res, evento);
  })
);

module.exports = router;
