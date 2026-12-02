const express = require('express');
const { Organization } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/v1/organizations/mine
// A organização de quem tem sessão iniciada. Só para o papel 'organizacao':
// um estudante recebe 403.
// Quando houver GET /organizations/:id, esta rota tem de ficar declarada
// ANTES dela; senão o Express trata "mine" como se fosse um id.
router.get(
  '/mine',
  requireAuth,
  requireRole('organizacao'),
  asyncHandler(async (req, res) => {
    const organizacao = await Organization.findOne({ dono: req.user.id });
    if (!organizacao) {
      return res.status(404).json({ erro: 'Ainda não criaste a tua organização.' });
    }
    res.json(organizacao);
  })
);

module.exports = router;
