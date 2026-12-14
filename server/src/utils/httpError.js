// Erro com um código HTTP. Serve para uma função auxiliar parar o pedido sem
// ter acesso ao "res":
//   throw new HttpError(404, 'Evento não encontrado.');
// O errorHandler (src/middleware/errors.js) transforma-o na resposta { erro }.
class HttpError extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

module.exports = HttpError;
