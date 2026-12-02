const jwt = require('jsonwebtoken');

// Depois de 7 dias o token expira e é preciso voltar a fazer login.
const VALIDADE = '7d';

// Cria o JWT com o id e o papel do utilizador.
// Quem souber o JWT_SECRET consegue criar tokens válidos para qualquer conta
// (incluindo a de admin), por isso o segredo fica só no .env e no Render.
function signToken(user) {
  return jwt.sign({ id: user._id.toString(), papel: user.papel }, process.env.JWT_SECRET, {
    expiresIn: VALIDADE,
  });
}

// Devolve o conteúdo do token ({ id, papel, iat, exp }). Lança um erro se o
// token tiver sido alterado, se tiver sido assinado com outro segredo ou se
// já tiver expirado. Só aceitamos o algoritmo com que assinamos (HS256).
function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };
