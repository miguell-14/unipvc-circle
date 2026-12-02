// Teste rápido: dois clientes Socket.IO ligados ao mesmo servidor.
// Uso: npm run test:socket            (usa http://localhost:3000)
//      node scripts/test-socket.js https://o-teu-url.onrender.com
const { io } = require('socket.io-client');

const url = process.argv[2] || 'http://localhost:3000';
const a = io(url);
const b = io(url);
const texto = `teste-${Date.now()}`;

const timeout = setTimeout(() => {
  console.error('FALHOU: o segundo cliente não recebeu a mensagem em 20 s');
  process.exit(1);
}, 20000);

b.on('mensagem', (m) => {
  if (m.texto === texto) {
    console.log(`OK: a mensagem "${texto}" chegou ao segundo cliente`);
    clearTimeout(timeout);
    a.close();
    b.close();
    process.exit(0);
  }
});

let ligados = 0;
const quandoLigado = () => {
  ligados += 1;
  if (ligados === 2) a.emit('mensagem', texto);
};
a.on('connect', quandoLigado);
b.on('connect', quandoLigado);
a.on('connect_error', (e) => console.error('erro a:', e.message));
b.on('connect_error', (e) => console.error('erro b:', e.message));
