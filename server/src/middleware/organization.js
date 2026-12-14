const { Organization } = require('../models');
const { requireAuth, requireRole } = require('./auth');
const asyncHandler = require('../utils/asyncHandler');

// Vai buscar a organização de quem fez o pedido e guarda-a em req.organizacao.
// É por aqui que a API sabe quem está a publicar: pelo token, nunca pelo corpo
// do pedido.
const loadOrganization = asyncHandler(async (req, res, next) => {
  req.organizacao = await Organization.findOne({ dono: req.user.id });
  if (!req.organizacao) {
    return res.status(403).json({ erro: 'Ainda não criaste a tua organização.' });
  }
  next();
});

// Os três passos que todas as rotas de gestão de eventos precisam. O Express
// aceita uma lista de middlewares e corre-os por ordem.
const requireOrganization = [requireAuth, requireRole('organizacao'), loadOrganization];

// Só organizações validadas pelo admin podem publicar.
// Usa-se depois do requireOrganization.
function requireValidated(req, res, next) {
  if (req.organizacao.estadoValidacao !== 'validada') {
    return res.status(403).json({ erro: 'A tua organização ainda não foi validada.' });
  }
  next();
}

module.exports = { requireOrganization, requireValidated };
