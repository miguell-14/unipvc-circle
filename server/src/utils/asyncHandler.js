// O Express 4 não apanha os erros de funções async. Se um await falhar dentro
// de uma rota (por exemplo, a base de dados não responde), o pedido fica sem
// resposta e o Node pode mesmo terminar o servidor.
// Este invólucro apanha o erro e passa-o ao next(), que o entrega ao
// errorHandler (src/middleware/errors.js). O Express 5 já faz isto sozinho.
//
// Uso: router.get('/me', asyncHandler(async (req, res) => { ... }));
module.exports = (fn) => (req, res, next) => fn(req, res, next).catch(next);
