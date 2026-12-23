const express = require('express');
const { Comment } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { findEvent } = require('../services/events');
const { emitToEvent } = require('../realtime');
const findPage = require('../utils/findPage');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

// Aqui os caminhos estão completos, porque os comentários vivem em dois sítios:
// /events/:id/comments (os de um evento) e /comments/:id (um comentário).
const router = express.Router();

// O que se mostra de quem comentou. O email fica de fora: a lista é pública.
const AUTOR = { path: 'autor', select: 'nome papel foto' };

// GET /api/v1/events/:id/comments?antes=&limite=
// Os últimos comentários, do mais antigo para o mais recente. Para ver os
// anteriores, o cliente envia em "antes" o createdAt do primeiro que tem.
router.get(
  '/events/:id/comments',
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    const { lista, temMais } = await findPage(Comment, { evento: evento._id }, req.query, AUTOR);
    // A lista vem do mais recente para o mais antigo. Uma conversa lê-se ao
    // contrário, por isso invertemo-la.
    res.json({ comentarios: lista.reverse(), temMais });
  })
);

// POST /api/v1/events/:id/comments
// Corpo: { texto }. Qualquer papel pode comentar, para a organização poder
// responder às perguntas no próprio evento.
router.post(
  '/events/:id/comments',
  requireAuth,
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    const comentario = await Comment.create({ evento: evento._id, autor: req.user.id, texto: req.body.texto });
    await comentario.populate(AUTOR);

    emitToEvent(evento._id, 'comment:new', comentario);
    res.status(201).json(comentario);
  })
);

// DELETE /api/v1/comments/:id
// Podem apagar: quem o escreveu, a organização que publicou o evento e o admin.
router.delete(
  '/comments/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    // Vai do comentário ao evento, e do evento à organização, para saber quem
    // é o dono dela.
    const comentario = await Comment.findById(req.params.id).populate({
      path: 'evento',
      select: 'organizacao',
      populate: { path: 'organizacao', select: 'dono' },
    });
    if (!comentario) throw new HttpError(404, 'Comentário não encontrado.');

    const { evento, autor } = comentario;
    const { id, papel } = req.user;
    if (!autor.equals(id) && !evento.organizacao.dono.equals(id) && papel !== 'admin') {
      throw new HttpError(403, 'Não podes apagar este comentário.');
    }

    await comentario.deleteOne();
    emitToEvent(evento._id, 'comment:deleted', { _id: comentario._id, evento: evento._id });
    res.status(204).end();
  })
);

module.exports = router;
