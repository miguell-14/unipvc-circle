const express = require('express');
const { Announcement } = require('../models');
const { requireOrganization, requireValidated } = require('../middleware/organization');
const { findEvent, assertOwner } = require('../services/events');
const { notifyAnnouncement } = require('../services/notifications');
const { readId } = require('../utils/query');
const findPage = require('../utils/findPage');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

const router = express.Router();

// O que acompanha cada aviso: quem o enviou e, se for sobre um evento, qual.
const DETALHES = [
  { path: 'organizacao', select: 'nome tipo logotipo dono' },
  { path: 'evento', select: 'titulo' },
];

// GET /api/v1/announcements?organizacao=&evento=&antes=&limite=
// Os avisos são públicos, tal como os eventos. Quem não recebeu a notificação
// vê-os na página do evento ou da organização.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const organizacao = readId(req.query, 'organizacao');
    const evento = readId(req.query, 'evento');
    const filtro = {};
    if (organizacao) filtro.organizacao = organizacao;
    if (evento) filtro.evento = evento;

    const { lista, temMais } = await findPage(Announcement, filtro, req.query, DETALHES);
    res.json({ avisos: lista, temMais });
  })
);

// GET /api/v1/announcements/:id
// O texto completo: na notificação só vão os primeiros 300 caracteres.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const aviso = await Announcement.findById(req.params.id).populate(DETALHES);
    if (!aviso) throw new HttpError(404, 'Aviso não encontrado.');
    res.json(aviso);
  })
);

// POST /api/v1/announcements
// Corpo: { texto, evento? }. Sem "evento", o aviso é geral.
// Aceita eventos cancelados ou que já terminaram, porque ainda pode haver o que
// dizer sobre eles ("o dinheiro é devolvido na sexta").
router.post(
  '/',
  requireOrganization,
  requireValidated,
  asyncHandler(async (req, res) => {
    const { texto, evento } = req.body;
    const aviso = new Announcement({ organizacao: req.organizacao._id, evento, texto });
    // O modelo não sabe de quem é o evento, por isso confirma-se aqui.
    if (aviso.evento) assertOwner(await findEvent(aviso.evento), req.organizacao);
    await aviso.save();

    await aviso.populate(DETALHES);
    await notifyAnnouncement(aviso);
    res.status(201).json(aviso);
  })
);

module.exports = router;
