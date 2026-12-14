// Testa a ligação em tempo real de um servidor a correr, sem criar dados.
// Uso, dentro de server/:
//   npm run test:socket                                     (http://localhost:3000)
//   npm run test:socket https://unipvc-circle.onrender.com
//
// Usa a conta estudante@demo.test, criada pelo npm run seed, com o
// DEMO_PASSWORD do .env. O teste completo do tempo real (quem recebe cada
// evento) está em test-api.js.
require('dotenv').config();
const { io } = require('socket.io-client');
const { criaPedido, verifica, resumo } = require('./helpers');

const url = process.argv[2] || 'http://localhost:3000';

// Tenta ligar e diz se conseguiu, em quanto tempo e com que erro.
function ligar(token) {
  const inicio = Date.now();
  // Só WebSocket, sem começar por pedidos HTTP: assim também se confirma que o
  // serviço de deploy os deixa passar.
  const socket = io(url, { auth: { token }, transports: ['websocket'], reconnection: false, timeout: 20000 });
  return new Promise((resolve) => {
    const acabar = (ligado, erro) => {
      socket.close();
      resolve({ ligado, erro, ms: Date.now() - inicio });
    };
    socket.on('connect', () => acabar(true));
    socket.on('connect_error', (e) => acabar(false, e.message));
  });
}

async function main() {
  console.log(`A testar ${url}\n`);

  let r = await ligar(undefined);
  verifica('sem sessão iniciada a ligação é recusada', !r.ligado && /Sessão inválida/.test(r.erro), r);

  if (!process.env.DEMO_PASSWORD) {
    console.log('(sem DEMO_PASSWORD no .env: não testei a ligação com sessão)');
    return resumo();
  }
  const login = await criaPedido(url)('POST', '/auth/login', {
    corpo: { email: 'estudante@demo.test', password: process.env.DEMO_PASSWORD },
  });
  verifica('login da conta estudante@demo.test', login.status === 200, { status: login.status });

  r = await ligar(login.json?.token);
  verifica(`com sessão iniciada liga por WebSocket (${r.ms} ms)`, r.ligado, r);
  resumo();
}

main().catch((err) => {
  // O fetch do Node só diz "fetch failed"; a causa verdadeira está em err.cause.
  console.error(`Não consegui testar ${url}: ${err.cause?.code || err.message}. O servidor está a correr?`);
  process.exitCode = 1;
});
