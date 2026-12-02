const mongoose = require('mongoose');

// Caminhos /api que não existem: 404 em JSON.
// Sem isto, o Express respondia com uma página HTML de erro.
function notFound(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada.' });
}

// Tratamento central dos erros, com o formato combinado em docs/api.md:
// { erro, detalhes? }. As rotas não precisam de try/catch: o asyncHandler
// passa o erro para aqui. O Express sabe que isto trata erros porque a
// função tem 4 parâmetros, por isso o "next" tem de ficar mesmo sem uso.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Falhou uma validação do modelo (required, enum, maxlength...):
  // 400 com a mensagem de cada campo.
  if (err instanceof mongoose.Error.ValidationError) {
    const detalhes = {};
    for (const [campo, e] of Object.entries(err.errors)) detalhes[campo] = e.message;
    return res.status(400).json({ erro: 'Dados inválidos.', detalhes });
  }

  // Id mal formado, por exemplo /events/abc.
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ erro: `Valor inválido em "${err.path}".` });
  }

  // Índice único violado: o MongoDB recusa com o código 11000.
  if (err.code === 11000) {
    const campo = Object.keys(err.keyValue || {})[0];
    const erro =
      campo === 'email' ? 'Já existe uma conta com este email.' : `Já existe um registo com este ${campo}.`;
    return res.status(409).json({ erro });
  }

  // Corpo do pedido com JSON mal escrito (o express.json() não o conseguiu ler).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'O corpo do pedido não é JSON válido.' });
  }

  // Qualquer outra coisa é um erro nosso: regista-se no log (no Render, em
  // Logs) e o cliente recebe uma mensagem genérica, sem detalhes internos.
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
}

module.exports = { notFound, errorHandler };
