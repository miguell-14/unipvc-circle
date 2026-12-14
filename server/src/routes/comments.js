const express = require('express');
const { Comment } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { findEvent } = require('../services/events');
const { emitToEvent } = require('../realtime');
const { readDate, readLimit } = require('../utils/query');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

// Aqui os caminhos estão completos, porque os comentários vivem em dois sítios:
// /events/:id/comments (os de um evento) e /comments/:id (um comentário).
const router = express.Router();

// O que se mostra de quem comentou. O email fica de fora: a lista é pública.
const AUTOR = { path: 'autor', select: 'nome papel' };

// GET /api/v1/events/:id/comments?antes=&limite=
// Os últimos comentários, do mais antigo para o mais recente. Para ver os
// anteriores, o cliente envia em "antes" o createdAt do primeiro que tem.
router.get(
  '/events/:id/comments',
  asyncHandler(async (req, res) => {
    const evento = await findEvent(req.params.id);
    const filtro = { evento: evento._id };
    const antes = readDate(req.query, 'antes');
    if (antes) filtro.createdAt = { $lt: antes };

    // A pesquisa vai do mais recente para o mais antigo, senão o limite
    // apanhava os primeiros comentários e não os últimos. O reverse() repõe a
    // ordem de leitura. Pede-se um a mais para saber se há anteriores.
    const limite = readLimit(req.query);
    const lista = await Comment.find(filtro).sort({ createdAt: -1 }).limit(limite + 1).populate(AUTOR);
    res.json({ comentarios: lista.slice(0, limite).reverse(), temMais: lista.length > limite });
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
