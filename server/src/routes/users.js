const express = require('express');
const { User, Organization, Event, Follow, Attendance } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { formatEvents } = require('../services/events');
const { readOption } = require('../utils/query');
const { validatePassword, hashPassword, checkPassword } = require('../utils/password');
const pick = require('../utils/pick');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/v1/users/me
// Devolve o utilizador do token. O frontend usa-o ao abrir a app para saber
// se o token guardado ainda serve e quem está com sessão iniciada.
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    // O token pode continuar válido depois de a conta ter sido apagada.
    if (!user) {
      return res.status(401).json({ erro: 'Esta conta já não existe.' });
    }
    res.json(user);
  })
);

// PATCH /api/v1/users/me
// Corpo: { nome?, foto? }   foto: '' tira a fotografia.
// O email e o papel não mudam aqui: o pick ignora-os.
router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw new HttpError(401, 'Esta conta já não existe.');
    user.set(pick(req.body, ['nome', 'foto']));
    await user.save(); // um nome curto ou um link errado dão 400 com os detalhes
    res.json(user);
  })
);

// PATCH /api/v1/users/me/password
// Corpo: { atual, nova }. Pede a palavra-passe atual: quem apanhar o telemóvel
// com a sessão aberta não consegue ficar com a conta.
// O token continua válido: só tem o id e o papel, que não mudam.
router.patch(
  '/me/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { atual, nova } = req.body;
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) throw new HttpError(401, 'Esta conta já não existe.');

    // typeof: a mesma proteção contra objetos que há no login.
    const certa = typeof atual === 'string' && (await checkPassword(atual, user.passwordHash));
    // 400 e não 401: o 401 faria a app terminar a sessão.
    if (!certa) {
      return res.status(400).json({ erro: 'Dados inválidos.', detalhes: { atual: 'A palavra-passe atual está errada.' } });
    }
    const erroNova = validatePassword(nova);
    if (erroNova) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: { nova: erroNova } });

    user.passwordHash = await hashPassword(nova);
    await user.save();
    res.status(204).end();
  })
);

// GET /api/v1/users/me/follows
// As organizações que o estudante segue, por ordem alfabética.
router.get(
  '/me/follows',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const ids = await Follow.distinct('organizacao', { utilizador: req.user.id });
    res.json(await Organization.find({ _id: { $in: ids } }).collation({ locale: 'pt' }).sort({ nome: 1 }));
  })
);

// GET /api/v1/users/me/attendances?tipo=&anteriores=
// "A minha agenda": os eventos marcados que ainda não terminaram, por data.
// Com "anteriores=true", os que já terminaram, do mais recente para o mais
// antigo, no máximo 20 (a secção "Eventos anteriores" do Perfil).
router.get(
  '/me/attendances',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const filtro = { utilizador: req.user.id };
    const tipo = readOption(req.query, 'tipo', Attendance.schema.path('tipo').enumValues);
    if (tipo) filtro.tipo = tipo;

    const anteriores = readOption(req.query, 'anteriores', ['true']);

    const ids = await Attendance.distinct('evento', filtro);
    const agora = new Date();
    const eventos = anteriores
      ? await Event.find({ _id: { $in: ids }, fim: { $lte: agora } }).sort({ inicio: -1 }).limit(20)
      : await Event.find({ _id: { $in: ids }, fim: { $gt: agora } }).sort({ inicio: 1 });
    const formatados = await formatEvents(eventos, req.user);
    res.json(formatados.map((evento) => ({ tipo: evento.minhaPresenca, evento })));
  })
);

module.exports = router;
