// Testa a autenticação de ponta a ponta contra um servidor a correr.
// Uso, dentro de server/:
//   npm run test:auth                                       (http://localhost:3000)
//   npm run test:auth https://unipvc-circle.onrender.com
//
// Cada execução cria uma conta de estudante de teste (teste-<hora>@teste.test).
// Se o DEMO_PASSWORD estiver no .env, testa também a conta organizacao@demo.test
// criada pelo seed.
require('dotenv').config();
const crypto = require('node:crypto');

const base = `${(process.argv[2] || 'http://localhost:3000').replace(/\/$/, '')}/api/v1`;
let falhas = 0;

async function pedido(metodo, caminho, { token, corpo } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + caminho, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function verifica(descricao, condicao, extra = '') {
  if (!condicao) falhas += 1;
  console.log(`${condicao ? 'ok    ' : 'FALHOU'} ${descricao}${extra && !condicao ? `  -> ${extra}` : ''}`);
}

async function main() {
  console.log(`A testar ${base}\n`);
  const email = `teste-${Date.now()}@teste.test`;
  const password = crypto.randomBytes(12).toString('hex'); // nunca é mostrada

  let r = await pedido('GET', '/users/me');
  verifica('sem token -> 401', r.status === 401, JSON.stringify(r));

  r = await pedido('GET', '/users/me', { token: 'isto.nao.e.um.token' });
  verifica('token inválido -> 401', r.status === 401, JSON.stringify(r));

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'A', email: 'x', password: 'curta', papel: 'admin' } });
  const campos = Object.keys(r.json?.detalhes || {}).sort().join(',');
  verifica('registo inválido -> 400 com detalhes de nome, email, password e papel',
    r.status === 400 && campos === 'email,nome,papel,password', JSON.stringify(r));

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Estudante de Teste', email, password } });
  const tokenEstudante = r.json?.token;
  verifica('registo -> 201 com token', r.status === 201 && typeof tokenEstudante === 'string', JSON.stringify(r));
  verifica('a resposta não traz o passwordHash', r.json?.user && !('passwordHash' in r.json.user));
  verifica('papel por omissão é estudante', r.json?.user?.papel === 'estudante');

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Outra', email, password } });
  verifica('email repetido -> 409', r.status === 409, JSON.stringify(r));

  r = await pedido('POST', '/auth/login', { corpo: { email, password: 'errada-123' } });
  verifica('login com palavra-passe errada -> 401', r.status === 401, JSON.stringify(r));

  r = await pedido('POST', '/auth/login', { corpo: { email: { $ne: null }, password: { $ne: null } } });
  verifica('login com injeção NoSQL -> 400', r.status === 400, JSON.stringify(r));

  r = await pedido('POST', '/auth/login', { corpo: { email: email.toUpperCase(), password } });
  verifica('login (email em maiúsculas) -> 200 com token', r.status === 200 && typeof r.json?.token === 'string', JSON.stringify(r));

  r = await pedido('GET', '/users/me', { token: r.json?.token });
  verifica('GET /users/me com token -> 200 e o utilizador certo', r.status === 200 && r.json?.email === email, JSON.stringify(r));

  r = await pedido('GET', '/organizations/mine', { token: tokenEstudante });
  verifica('estudante numa rota de organização -> 403', r.status === 403, JSON.stringify(r));

  r = await pedido('GET', '/nao-existe');
  verifica('rota que não existe -> 404 em JSON', r.status === 404 && r.json?.erro !== undefined, JSON.stringify(r));

  if (process.env.DEMO_PASSWORD) {
    r = await pedido('POST', '/auth/login', { corpo: { email: 'organizacao@demo.test', password: process.env.DEMO_PASSWORD } });
    verifica('login da conta organizacao@demo.test (seed) -> 200', r.status === 200, `status ${r.status}`);
    r = await pedido('GET', '/organizations/mine', { token: r.json?.token });
    verifica('organização na sua rota passa o 403 (404: ainda sem organização)', r.status === 404 || r.status === 200, JSON.stringify(r));
  } else {
    console.log('(sem DEMO_PASSWORD no .env: não testei as contas do seed)');
  }

  console.log(falhas === 0 ? '\nTudo certo.' : `\n${falhas} verificação(ões) falharam.`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().catch((err) => {
  // O fetch do Node só diz "fetch failed"; a causa verdadeira está em err.cause.
  if (err.message === 'fetch failed') {
    console.error(`Não consegui ligar a ${base} (${err.cause?.code || err.cause?.message || 'sem resposta'}).`);
    console.error('O servidor está a correr? Em local, abre outro terminal e corre "npm run dev" dentro de server/.');
  } else {
    console.error('Erro a correr o teste:', err.message);
  }
  process.exitCode = 1;
});
