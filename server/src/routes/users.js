const express = require('express');
const { User } = require('../models');
const { requireAuth } = require('../middleware/auth');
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

module.exports = router;
