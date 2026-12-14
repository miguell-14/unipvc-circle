const { Server } = require('socket.io');
const { verifyToken } = require('./utils/token');

// Tempo real com Socket.IO. As rotas não usam o "io" diretamente: chamam
// emitToUsers() e este ficheiro trata das salas.
let io;

function startRealtime(server) {
  io = new Server(server);

  // Corre antes de cada ligação. O cliente envia o token com
  // io({ auth: { token } }). Sem token válido a ligação é recusada e o cliente
  // recebe a mensagem no evento "connect_error".
  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(socket.handshake.auth.token);
      next();
    } catch {
      next(new Error('Sessão inválida ou expirada. Inicia sessão outra vez.'));
    }
  });

  // Cada utilizador tem a sua sala. Se tiver a app aberta no telemóvel e no
  // computador, os dois sockets ficam na mesma sala e recebem tudo.
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.user.id}`);
  });
}

// Envia um evento só a estes utilizadores (aos que estiverem ligados).
function emitToUsers(ids, nome, dados) {
  // Atenção: io.to([]) não envia a ninguém em particular, envia a TODA a
  // gente. Sem esta linha, o evento de uma organização sem seguidores
  // aparecia a todos os utilizadores ligados.
  if (ids.length === 0) return;
  io.to(ids.map((id) => `user:${id}`)).emit(nome, dados);
}

module.exports = { startRealtime, emitToUsers };
