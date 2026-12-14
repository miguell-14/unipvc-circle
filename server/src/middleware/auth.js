const { verifyToken } = require('../utils/token');

// Lê o token do cabeçalho "Authorization: Bearer <token>". Sem token, dá null.
function readToken(req) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  return tipo === 'Bearer' && token ? token : null;
}

// Exige um token válido.
// Sem token, ou com um token inválido ou expirado: 401.
// Se estiver tudo bem, guarda { id, papel } em req.user para as rotas usarem.
function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ erro: 'É preciso iniciar sessão.' });
  }
  try {
    const { id, papel } = verifyToken(token);
    // O papel vem do próprio token, sem ir à base de dados. Consequência: se
    // o admin mudar o papel de alguém, a mudança só conta quando essa pessoa
    // voltar a fazer login (no máximo 7 dias depois).
    req.user = { id, papel };
    next();
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada. Inicia sessão outra vez.' });
  }
}

// Para rotas públicas que mostram mais alguma coisa a quem tem sessão iniciada
// (por exemplo, se já marcou "Vou"). Com um token válido preenche req.user; sem
// token, ou com um token expirado, segue como visitante. Assim uma sessão
// antiga não impede ninguém de abrir uma página pública.
function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const { id, papel } = verifyToken(token);
      req.user = { id, papel };
    } catch {
      // Token inválido: fica sem req.user, como um visitante.
    }
  }
  next();
}

// Só deixa passar os papéis indicados; os outros recebem 403.
// Usa-se sempre depois do requireAuth, que é quem preenche req.user:
//   router.get('/mine', requireAuth, requireRole('organizacao'), ...)
//   router.get('/', requireAuth, requireRole('admin'), ...)
function requireRole(...papeis) {
  return (req, res, next) => {
    if (!papeis.includes(req.user.papel)) {
      return res.status(403).json({ erro: 'Não tens permissão para fazer isto.' });
    }
    next();
  };
}

module.exports = { requireAuth, optionalAuth, requireRole };
