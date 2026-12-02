require('dotenv').config();

// O DNS por defeito de algumas redes falha na resolução SRV do Atlas
// (erro querySrv EBADRESP). Forçamos servidores DNS públicos.
require('node:dns').setServers(['1.1.1.1', '8.8.8.8']);

const path = require('path');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

// Regista os modelos no Mongoose. Quando a ligação abre, o Mongoose cria
// os índices que faltam (autoIndex), incluindo os únicos de Follow e Attendance.
require('./models');

const { notFound, errorHandler } = require('./middleware/errors');

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

// Sem o segredo do JWT não há login possível. Mais vale o servidor não
// arrancar, com uma mensagem clara, do que arrancar com um segredo fraco.
// No Render, um deploy que não arranca não substitui a versão em produção.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('Falta o JWT_SECRET no .env (mínimo 32 caracteres). Ver o README.');
  process.exit(1);
}

const app = express();
app.use(express.json());

// Estado da ligação à base de dados, para o /health
function dbState() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

// GET /api/v1/health
app.get('/api/v1/health', (req, res) => {
  res.json({ ok: true, db: dbState(), uptime: Math.round(process.uptime()) });
});

// Rotas da API: cada ficheiro de routes/ trata de um recurso
app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/users', require('./routes/users'));
app.use('/api/v1/organizations', require('./routes/organizations'));

// Qualquer outro caminho /api responde 404 em JSON
app.use('/api', notFound);

// O servidor também serve a página de teste de client/ (um só URL, sem CORS)
app.use(express.static(path.join(__dirname, '..', '..', 'client')));

// Tratamento de erros: tem de ser o último app.use
app.use(errorHandler);

// Socket.IO no mesmo servidor HTTP
const server = http.createServer(app);
const io = new Server(server);

io.on('connection', (socket) => {
  io.emit('ligados', io.engine.clientsCount);

  // Evento de teste: reenvia a mensagem a todos os ligados (incluindo quem enviou)
  socket.on('mensagem', (texto) => {
    const limpo = String(texto || '').slice(0, 500);
    if (!limpo) return;
    io.emit('mensagem', { texto: limpo, hora: new Date().toISOString() });
  });

  socket.on('disconnect', () => {
    io.emit('ligados', io.engine.clientsCount);
  });
});

// Liga à base de dados sem impedir o servidor de arrancar
async function connectDb() {
  if (!MONGODB_URI) {
    console.warn('MONGODB_URI não definida: a arrancar sem base de dados.');
    return;
  }
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('Ligado ao MongoDB.');
  } catch (err) {
    console.error('Falha ao ligar ao MongoDB:', err.message);
  }
}

server.listen(PORT, () => {
  console.log(`Servidor a ouvir na porta ${PORT}`);
  connectDb();
});