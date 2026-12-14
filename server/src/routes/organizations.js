const express = require('express');
const { Organization, Follow } = require('../models');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const { notifyValidation } = require('../services/notifications');
const { readOption } = require('../utils/query');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const pick = require('../utils/pick');

const router = express.Router();

const TIPOS = Organization.schema.path('tipo').enumValues;
const ESTADOS = Organization.schema.path('estadoValidacao').enumValues;

// Procura a organização do caminho. Um id mal formado dá 400 (CastError).
async function findOrganization(id) {
  const organizacao = await Organization.findById(id);
  if (!organizacao) throw new HttpError(404, 'Organização não encontrada.');
  return organizacao;
}

// GET /api/v1/organizations?tipo=&estado=
// As organizações validadas, por ordem alfabética. Só o admin pode pedir as
// outras, com "estado"; para os restantes esse parâmetro é ignorado.
router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filtro = { estadoValidacao: 'validada' };
    const estado = readOption(req.query, 'estado', ESTADOS);
    const tipo = readOption(req.query, 'tipo', TIPOS);
    if (estado && req.user?.papel === 'admin') filtro.estadoValidacao = estado;
    if (tipo) filtro.tipo = tipo;

    // O collation ordena à portuguesa: sem ele, "Á" ficava depois de "Z".
    const pesquisa = Organization.find(filtro).collation({ locale: 'pt' }).sort({ nome: 1 });
    // O admin precisa de saber quem pede a validação. Para os outros, "dono"
    // continua a ser só o id: o email é um dado pessoal.
    if (req.user?.papel === 'admin') pesquisa.populate('dono', 'nome email');
    res.json(await pesquisa);
  })
);

// GET /api/v1/organizations/mine
// A organização de quem tem sessão iniciada. Só para o papel 'organizacao':
// um estudante recebe 403.
// Tem de ficar declarada ANTES de /:id; senão o Express trata "mine" como se
// fosse um id.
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

// GET /api/v1/organizations/:id
// A página da organização, com o número de seguidores e se quem pede a segue.
router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const organizacao = await findOrganization(req.params.id);

    // Enquanto não estiver validada, só o dono e o admin a veem. Para os
    // outros é como se não existisse.
    const eDono = organizacao.dono.equals(req.user?.id);
    const eAdmin = req.user?.papel === 'admin';
    if (organizacao.estadoValidacao !== 'validada' && !eDono && !eAdmin) {
      throw new HttpError(404, 'Organização não encontrada.');
    }

    const [seguidores, follow] = await Promise.all([
      Follow.countDocuments({ organizacao: organizacao._id }),
      req.user ? Follow.exists({ utilizador: req.user.id, organizacao: organizacao._id }) : null,
    ]);
    res.json({ ...organizacao.toJSON(), seguidores, aSeguir: follow !== null });
  })
);

// POST /api/v1/organizations
// Corpo: { nome, descricao?, tipo, logotipo? }
// Fica 'pendente' até o admin a validar. Se a conta já tiver uma organização,
// ou se o nome já existir, os índices únicos dão 409.
router.post(
  '/',
  requireAuth,
  requireRole('organizacao'),
  asyncHandler(async (req, res) => {
    const dados = pick(req.body, ['nome', 'descricao', 'tipo', 'logotipo']);
    const organizacao = await Organization.create({ ...dados, dono: req.user.id });
    res.status(201).json(organizacao);
  })
);

// PATCH /api/v1/organizations/:id
// Corpo: { nome?, descricao?, logotipo? }. Só o dono pode editar.
router.patch(
  '/:id',
  requireAuth,
  requireRole('organizacao'),
  asyncHandler(async (req, res) => {
    const organizacao = await findOrganization(req.params.id);
    if (!organizacao.dono.equals(req.user.id)) {
      throw new HttpError(403, 'Esta organização é de outra conta.');
    }

    organizacao.set(pick(req.body, ['nome', 'descricao', 'logotipo']));
    // Uma organização rejeitada que corrige os dados volta à lista do admin.
    if (organizacao.estadoValidacao === 'rejeitada') organizacao.estadoValidacao = 'pendente';
    await organizacao.save();
    res.json(organizacao);
  })
);

// PATCH /api/v1/organizations/:id/validation
// Corpo: { estado }   'validada' ou 'rejeitada'. Só o admin.
router.patch(
  '/:id/validation',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { estado } = req.body;
    if (estado !== 'validada' && estado !== 'rejeitada') {
      throw new HttpError(400, 'O estado tem de ser "validada" ou "rejeitada".');
    }

    const organizacao = await findOrganization(req.params.id);
    const mudou = organizacao.estadoValidacao !== estado;
    organizacao.estadoValidacao = estado;
    await organizacao.save();

    // Validar outra vez uma organização já validada não volta a avisar o dono.
    if (mudou) await notifyValidation(organizacao);
    res.json(organizacao);
  })
);

// PUT /api/v1/organizations/:id/follow
router.put(
  '/:id/follow',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const organizacao = await findOrganization(req.params.id);
    if (organizacao.estadoValidacao !== 'validada') {
      throw new HttpError(404, 'Organização não encontrada.');
    }

    // upsert: cria o registo se não existir. Se já existir não há nada a
    // mudar, por isso seguir duas vezes dá o mesmo resultado.
    const follow = { utilizador: req.user.id, organizacao: organizacao._id };
    await Follow.updateOne(follow, {}, { upsert: true });

    const seguidores = await Follow.countDocuments({ organizacao: organizacao._id });
    res.json({ aSeguir: true, seguidores });
  })
);

// DELETE /api/v1/organizations/:id/follow
// Também responde 200 se não a seguia: o resultado é o mesmo.
router.delete(
  '/:id/follow',
  requireAuth,
  requireRole('estudante'),
  asyncHandler(async (req, res) => {
    const organizacao = await findOrganization(req.params.id);
    await Follow.deleteOne({ utilizador: req.user.id, organizacao: organizacao._id });

    const seguidores = await Follow.countDocuments({ organizacao: organizacao._id });
    res.json({ aSeguir: false, seguidores });
  })
);

module.exports = router;
