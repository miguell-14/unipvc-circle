const express = require('express');
const { User, Organization, Event, Follow, Attendance } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { formatEvents } = require('../services/events');
const { readOption } = require('../utils/query');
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

// GET /api/v1/users/me/attendances?tipo=
// "A minha agenda": os eventos marcados que ainda não terminaram, por data.
router.get(
  '/me/attendances',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const filtro = { utilizador: req.user.id };
    const tipo = readOption(req.query, 'tipo', Attendance.schema.path('tipo').enumValues);
    if (tipo) filtro.tipo = tipo;

    const ids = await Attendance.distinct('evento', filtro);
    const eventos = await Event.find({ _id: { $in: ids }, fim: { $gt: new Date() } }).sort({ inicio: 1 });
    const formatados = await formatEvents(eventos, req.user);
    res.json(formatados.map((evento) => ({ tipo: evento.minhaPresenca, evento })));
  })
);

module.exports = router;
