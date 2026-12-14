const express = require('express');
const { User, Organization, Follow } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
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

module.exports = router;
