const express = require('express');
const { Image } = require('../models');
const { requireAuth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

const router = express.Router();

const TIPOS = Image.schema.path('tipo').enumValues; // JPEG, PNG e WebP
const MAXIMO_POR_DIA = 30;
const DIA = 24 * 60 * 60 * 1000; // em milissegundos

// O tipo verdadeiro de um ficheiro está nos primeiros bytes (a "assinatura"),
// e não no nome nem no Content-Type, que quem envia escolhe à vontade.
// Devolve o tipo, ou null se não for uma imagem que aceitamos.
function detectType(bytes) {
  const comeca = (assinatura, posicao = 0) =>
    bytes.subarray(posicao, posicao + assinatura.length).equals(Buffer.from(assinatura));
  if (comeca([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (comeca([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (comeca('RIFF') && comeca('WEBP', 8)) return 'image/webp';
  return null;
}

// POST /api/v1/images
// O corpo são os bytes da imagem, e não JSON, com "Content-Type: image/jpeg",
// image/png ou image/webp. Máximo 1 MB. Responde 201 { url }: o caminho a pôr
// na imagem de um evento, no logótipo da organização ou na fotografia de perfil.
// Qualquer conta com sessão (os estudantes também têm fotografia). A
// organização não precisa de estar validada, porque o logótipo escolhe-se
// antes, ao criar a organização. O limite de 30 por dia trava os abusos.
router.post(
  '/',
  requireAuth,
  // Põe os bytes em req.body (um Buffer). Com mais de 1 MB, o pedido para
  // logo com 413 (ver middleware/errors.js), sem guardar o resto em memória.
  // Os outros tipos não são lidos e dão 400 em baixo.
  express.raw({ type: TIPOS, limit: '1mb' }),
  asyncHandler(async (req, res) => {
    const tipo = Buffer.isBuffer(req.body) && detectType(req.body);
    if (!tipo) throw new HttpError(400, 'Envia uma imagem JPEG, PNG ou WebP.');

    // Qualquer pessoa pode criar uma conta de organização. Sem este limite,
    // uma só conta podia encher a base (512 MB no plano gratuito do Atlas).
    const recentes = await Image.countDocuments({
      dono: req.user.id,
      createdAt: { $gt: new Date(Date.now() - DIA) },
    });
    if (recentes >= MAXIMO_POR_DIA) {
      throw new HttpError(429, `Já enviaste ${MAXIMO_POR_DIA} imagens nas últimas 24 horas. Tenta mais tarde.`);
    }

    const imagem = await Image.create({ dados: req.body, tipo, dono: req.user.id });
    res.status(201).json({ url: `/api/v1/images/${imagem._id}` });
  })
);

// GET /api/v1/images/:id
// Pública, como as páginas onde as imagens aparecem. Um id mal formado dá 400.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const imagem = await Image.findById(req.params.id);
    if (!imagem) throw new HttpError(404, 'Imagem não encontrada.');
    res.set({
      // Uma imagem nunca muda: trocar a fotografia cria outra, com outro id.
      // Por isso o browser pode guardá-la durante um ano sem voltar a pedir.
      'Cache-Control': 'public, max-age=31536000, immutable',
      // O browser não tenta adivinhar o tipo: trata sempre o ficheiro como
      // imagem, mesmo que alguém tenha escondido lá dentro outra coisa.
      'X-Content-Type-Options': 'nosniff',
    });
    res.type(imagem.tipo).send(imagem.dados);
  })
);

module.exports = router;
