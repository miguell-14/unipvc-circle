const { Server } = require('socket.io');
const { verifyToken } = require('./utils/token');

// Tempo real com Socket.IO. As rotas não usam o "io" diretamente: chamam
// emitToUsers() ou emitToEvent() e este ficheiro trata das salas.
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

  io.on('connection', (socket) => {
    // Cada utilizador tem a sua sala. Se tiver a app aberta no telemóvel e no
    // computador, os dois sockets ficam na mesma sala e recebem tudo.
    socket.join(`user:${socket.data.user.id}`);

    // Quem tem a página de um evento aberta está também na sala desse evento,
    // para receber os comentários ao vivo. "confirmar" é uma função que vem do
    // cliente: chamá-la diz-lhe que já entrou (no Socket.IO chama-se
    // "acknowledgement").
    // O id pode ser qualquer coisa que alguém se lembre de enviar, e um erro
    // aqui dentro parava o servidor para toda a gente. Por isso confirma-se
    // primeiro que é texto.
    socket.on('event:join', (id, confirmar) => {
      if (typeof id !== 'string') return;
      socket.join(`event:${id}`);
      if (typeof confirmar === 'function') confirmar();
    });
    socket.on('event:leave', (id) => {
      if (typeof id === 'string') socket.leave(`event:${id}`);
    });
  });
}

// Envia um evento só a estes utilizadores (aos que estiverem ligados).
function emitToUsers(ids, nome, dados) {
  // Atenção: io.to([]) não envia a ninguém em particular, envia a TODA a
  // gente. Sem esta linha, o evento de uma organização sem seguidores
  // aparecia a todos os utilizadores ligados.
  if (ids.length === 0) return;
  // O "?." é para o npm run seed: ele cria notificações sem ter um servidor a
  // correr, e nesse caso não há ninguém ligado.
  io?.to(ids.map((id) => `user:${id}`)).emit(nome, dados);
}

// Envia a quem tem a página deste evento aberta.
function emitToEvent(id, nome, dados) {
  io.to(`event:${id}`).emit(nome, dados);
}

module.exports = { startRealtime, emitToUsers, emitToEvent };
