const express = require('express');
const { Follow, Organization } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { listEvents } = require('../services/events');
const { readDate, readLimit } = require('../utils/query');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/v1/feed?antes=&limite=
// Eventos das organizações que o estudante segue e que ainda não terminaram,
// dos publicados há menos tempo para os mais antigos. É a mesma ordem do tempo
// real: um event:new entra no topo.
// Para carregar mais, o cliente envia em "antes" o createdAt do último evento
// que tem. Não usamos páginas numeradas porque, se entrasse um evento novo no
// topo, a página 2 repetia o último da página 1.
router.get(
  '/',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const seguidas = await Follow.distinct('organizacao', { utilizador: req.user.id });
    // Das seguidas, só as que continuam validadas.
    const validadas = await Organization.distinct('_id', { _id: { $in: seguidas }, estadoValidacao: 'validada' });
    const filtro = { organizacao: { $in: validadas }, fim: { $gt: new Date() } };

    const antes = readDate(req.query, 'antes');
    if (antes) filtro.createdAt = { $lt: antes };

    const lista = await listEvents(filtro, {
      ordem: { createdAt: -1 },
      limite: readLimit(req.query),
      user: req.user,
    });
    res.json(lista);
  })
);

module.exports = router;
