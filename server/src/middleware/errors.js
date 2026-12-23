const mongoose = require('mongoose');
const HttpError = require('../utils/httpError');

// Mensagens dos índices únicos, por campo.
const REPETIDO = {
  email: 'Já existe uma conta com este email.',
  nome: 'Já existe uma organização com este nome.',
  dono: 'Esta conta já tem uma organização.',
};

// Junta a mensagem de cada campo que falhou a validação do modelo.
function validationDetails(err) {
  const detalhes = {};
  for (const [campo, e] of Object.entries(err.errors)) {
    // Um valor do tipo errado (por exemplo uma data que não é uma data) traz
    // uma mensagem técnica em inglês do Mongoose, que trocamos por esta.
    detalhes[campo] = e instanceof mongoose.Error.CastError ? 'Valor inválido.' : e.message;
  }
  return detalhes;
}

// Caminhos /api que não existem: 404 em JSON.
// Sem isto, o Express respondia com uma página HTML de erro.
function notFound(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada.' });
}

// Tratamento central dos erros, para terem todos o mesmo formato:
// { erro, detalhes? }. As rotas não precisam de try/catch: o asyncHandler
// passa o erro para aqui. O Express sabe que isto trata erros porque a
// função tem 4 parâmetros, por isso o "next" tem de ficar mesmo sem uso.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Erros lançados por nós, já com o código e a mensagem certos.
  if (err instanceof HttpError) {
    return res.status(err.status).json({ erro: err.message });
  }

  // Falhou uma validação do modelo (required, enum, maxlength...):
  // 400 com a mensagem de cada campo.
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ erro: 'Dados inválidos.', detalhes: validationDetails(err) });
  }

  // Id mal formado, por exemplo /events/abc.
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ erro: `Valor inválido em "${err.path}".` });
  }

  // Índice único violado: o MongoDB recusa com o código 11000.
  if (err.code === 11000) {
    const campo = Object.keys(err.keyValue || {})[0];
    return res.status(409).json({ erro: REPETIDO[campo] || 'Este registo já existe.' });
  }

  // Corpo do pedido com JSON mal escrito (o express.json() não o conseguiu ler).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'O corpo do pedido não é JSON válido.' });
  }

  // O corpo passou do limite: 1 MB nas imagens (routes/images.js) e 100 KB no
  // JSON, o valor por omissão do express.json().
  if (err.type === 'entity.too.large') {
    const erro = req.is('image/*') ? 'A imagem tem mais de 1 MB.' : 'O pedido é demasiado grande.';
    return res.status(413).json({ erro });
  }

  // Qualquer outra coisa é um erro nosso: regista-se no log (no Render, em
  // Logs) e o cliente recebe uma mensagem genérica, sem detalhes internos.
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
}

module.exports = { notFound, errorHandler, validationDetails };
