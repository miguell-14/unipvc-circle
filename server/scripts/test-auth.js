// Testa a autenticação de ponta a ponta contra um servidor a correr.
// Uso, dentro de server/:
//   npm run test:auth                                       (http://localhost:3000)
//   npm run test:auth https://unipvc-circle.onrender.com
//
// Não cria contas: o registo envia um email de confirmação, e enviar emails
// para endereços de teste que não existem prejudica a conta do Brevo. O registo
// completo (com a confirmação) está no npm run test:api, onde os emails ficam
// numa lista. Aqui, a parte com sessão usa as contas do seed
// (estudante@demo.test e organizacao@demo.test), se o DEMO_PASSWORD estiver no .env.
require('dotenv').config();
const { criaPedido, verifica, resumo } = require('./helpers');

const url = process.argv[2] || 'http://localhost:3000';
const pedido = criaPedido(url);

async function main() {
  console.log(`A testar ${url}\n`);

  let r = await pedido('GET', '/users/me');
  verifica('sem token -> 401', r.status === 401, r);

  r = await pedido('GET', '/users/me', { token: 'isto.nao.e.um.token' });
  verifica('token inválido -> 401', r.status === 401, r);

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'A', email: 'x', password: 'curta', papel: 'admin' } });
  const campos = Object.keys(r.json?.detalhes || {}).sort().join(',');
  verifica('registo inválido -> 400 com detalhes de nome, email, password e papel',
    r.status === 400 && campos === 'email,nome,papel,password', r);

  r = await pedido('POST', '/auth/register', { corpo: { nome: 'Fora do IPVC', email: 'alguem@gmail.com', password: 'uma-pass-valida' } });
  verifica('registo com email de fora do IPVC -> 400', r.status === 400 && r.json?.detalhes?.email !== undefined, r);

  r = await pedido('POST', '/auth/login', { corpo: { email: 'estudante@demo.test', password: 'errada-123' } });
  verifica('login com palavra-passe errada -> 401', r.status === 401, r);

  r = await pedido('POST', '/auth/login', { corpo: { email: { $ne: null }, password: { $ne: null } } });
  verifica('login com injeção NoSQL -> 400', r.status === 400, r);

  r = await pedido('GET', '/nao-existe');
  verifica('rota que não existe -> 404 em JSON', r.status === 404 && r.json?.erro !== undefined, r);

  if (process.env.DEMO_PASSWORD) {
    const password = process.env.DEMO_PASSWORD;
    r = await pedido('POST', '/auth/login', { corpo: { email: 'ESTUDANTE@demo.test', password } });
    const tokenEstudante = r.json?.token;
    verifica('login (email em maiúsculas) -> 200 com token', r.status === 200 && typeof tokenEstudante === 'string', { status: r.status });
    verifica('a resposta não traz o passwordHash', r.json?.user && !('passwordHash' in r.json.user));

    r = await pedido('GET', '/users/me', { token: tokenEstudante });
    verifica('GET /users/me com token -> 200 e o utilizador certo', r.status === 200 && r.json?.email === 'estudante@demo.test', r);

    r = await pedido('GET', '/organizations/mine', { token: tokenEstudante });
    verifica('estudante numa rota de organização -> 403', r.status === 403, r);

    r = await pedido('POST', '/auth/login', { corpo: { email: 'organizacao@demo.test', password } });
    verifica('login da conta organizacao@demo.test (seed) -> 200', r.status === 200, { status: r.status });
    r = await pedido('GET', '/organizations/mine', { token: r.json?.token });
    verifica('organização na sua rota passa o 403 (404: ainda sem organização)', r.status === 404 || r.status === 200, r);
  } else {
    console.log('(sem DEMO_PASSWORD no .env: não testei o login nem as rotas com sessão)');
  }

  resumo();
}

main().catch((err) => {
  // O fetch do Node só diz "fetch failed"; a causa verdadeira está em err.cause.
  if (err.message === 'fetch failed') {
    console.error(`Não consegui ligar a ${url} (${err.cause?.code || err.cause?.message || 'sem resposta'}).`);
    console.error('O servidor está a correr? Em local, abre outro terminal e corre "npm run dev" dentro de server/.');
  } else {
    console.error('Erro a correr o teste:', err.message);
  }
  process.exitCode = 1;
});
