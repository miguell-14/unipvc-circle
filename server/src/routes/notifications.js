const express = require('express');
const { Notification } = require('../models');
const { requireAuth } = require('../middleware/auth');
const findPage = require('../utils/findPage');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

const router = express.Router();

// As notificações são pessoais: todas as rotas deste ficheiro exigem sessão e
// só mexem nas de quem faz o pedido. Quem as cria é o services/notifications.js.
router.use(requireAuth);

// GET /api/v1/notifications?antes=&limite=
// Da mais recente para a mais antiga. O "naoLidas" conta todas as que estão por
// ler, e não só as desta página: é o número que aparece na navegação.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const minhas = { destinatario: req.user.id };
    const [{ lista, temMais }, naoLidas] = await Promise.all([
      findPage(Notification, minhas, req.query),
      Notification.countDocuments({ ...minhas, lida: false }),
    ]);
    res.json({ notificacoes: lista, temMais, naoLidas });
  })
);

// PATCH /api/v1/notifications/read-all
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const porLer = { destinatario: req.user.id, lida: false };
    const { modifiedCount } = await Notification.updateMany(porLer, { lida: true });
    res.json({ atualizadas: modifiedCount });
  })
);

// PATCH /api/v1/notifications/:id/read
router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    // Procura pelo id e pelo destinatário. A notificação de outra pessoa dá 404,
    // como se não existisse: um 403 confirmava que ela existe.
    const notificacao = await Notification.findOneAndUpdate(
      { _id: req.params.id, destinatario: req.user.id },
      { lida: true },
      { new: true } // devolve já a versão alterada
    );
    if (!notificacao) throw new HttpError(404, 'Notificação não encontrada.');
    res.json(notificacao);
  })
);

module.exports = router;
