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

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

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

// O servidor também serve a página de teste de client/ (um só URL, sem CORS)
app.use(express.static(path.join(__dirname, '..', '..', 'client')));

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