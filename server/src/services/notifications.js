const { Follow, Attendance, Notification } = require('../models');
const { emitToUsers } = require('../realtime');

// Datas na hora de Portugal. O servidor do Render trabalha em UTC, por isso é
// preciso dizer o fuso; senão, no verão, as notificações diziam uma hora a menos.
const formatoData = new Intl.DateTimeFormat('pt-PT', {
  timeZone: 'Europe/Lisbon',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

const getFollowers = (organizacaoId) => Follow.distinct('utilizador', { organizacao: organizacaoId });
const getAttendees = (eventoId) => Attendance.distinct('utilizador', { evento: eventoId });

// Guarda uma notificação para cada destinatário e envia-a a quem estiver
// ligado. Quem não estiver, vê-a na lista quando abrir a app.
async function notify(destinatarios, dados) {
  // O Set tira os repetidos: quem segue a organização e também marcou "Vou"
  // recebe uma só notificação.
  const ids = [...new Set(destinatarios.map(String))];
  if (ids.length === 0) return;
  const criadas = await Notification.insertMany(ids.map((id) => ({ destinatario: id, ...dados })));
  for (const notificacao of criadas) {
    emitToUsers([notificacao.destinatario], 'notification:new', notificacao);
  }
}

// Evento publicado: entra no feed dos seguidores (event:new) e cria a
// notificação. O event:new vai primeiro, para o feed atualizar logo.
async function notifyNewEvent(evento) {
  const seguidores = await getFollowers(evento.organizacao._id);
  emitToUsers(seguidores, 'event:new', evento);
  await notify(seguidores, {
    tipo: 'evento_novo',
    referencia: evento._id,
    modeloReferencia: 'Event',
    texto: `${evento.organizacao.nome} publicou: ${evento.titulo}`,
  });
}

// Mudou a hora ou o local: avisa quem marcou "Vou" ou "Tenho interesse".
async function notifyChangedEvent(evento) {
  const quando = formatoData.formatRange(evento.inicio, evento.fim);
  await notify(await getAttendees(evento._id), {
    tipo: 'evento_alterado',
    referencia: evento._id,
    modeloReferencia: 'Event',
    texto: `${evento.organizacao.nome} alterou "${evento.titulo}". Fica assim: ${quando}, ${evento.local}.`,
  });
}

// Evento cancelado: avisa os seguidores e quem o marcou.
async function notifyCancelledEvent(evento) {
  const [seguidores, marcaram] = await Promise.all([
    getFollowers(evento.organizacao._id),
    getAttendees(evento._id),
  ]);
  await notify([...seguidores, ...marcaram], {
    tipo: 'evento_cancelado',
    referencia: evento._id,
    modeloReferencia: 'Event',
    texto: `${evento.organizacao.nome} cancelou "${evento.titulo}": ${evento.motivoCancelamento}`,
  });
}

// Aviso escrito pela organização: vai para os seguidores e, se for sobre um
// evento, também para quem o marcou.
async function notifyAnnouncement({ _id, organizacao, evento, texto }) {
  const [seguidores, marcaram] = await Promise.all([
    getFollowers(organizacao._id),
    evento ? getAttendees(evento._id) : [],
  ]);
  await notify([...seguidores, ...marcaram], {
    tipo: 'aviso',
    referencia: _id,
    modeloReferencia: 'Announcement',
    texto: `${organizacao.nome}${evento ? `, sobre "${evento.titulo}"` : ''}: ${texto}`,
  });
}

// O admin validou ou rejeitou uma organização: avisa o dono.
async function notifyValidation(organizacao) {
  const validada = organizacao.estadoValidacao === 'validada';
  await notify([organizacao.dono], {
    tipo: validada ? 'organizacao_validada' : 'organizacao_rejeitada',
    referencia: organizacao._id,
    modeloReferencia: 'Organization',
    texto: validada
      ? `${organizacao.nome} foi validada. Já podes publicar eventos.`
      : `${organizacao.nome} não foi validada. Corrige os dados para voltar a pedir a validação.`,
  });
}

// Quando isto corre, o evento ou o aviso já está gravado. Se as notificações
// falharem, registamos o erro no log e o pedido continua: com um erro 500, a
// organização ia tentar outra vez e publicava em duplicado.
const logErrors = (fn) => (...args) =>
  fn(...args).catch((err) => console.error('Falhou o envio de notificações:', err));

module.exports = {
  notifyNewEvent: logErrors(notifyNewEvent),
  notifyChangedEvent: logErrors(notifyChangedEvent),
  notifyCancelledEvent: logErrors(notifyCancelledEvent),
  notifyAnnouncement: logErrors(notifyAnnouncement),
  notifyValidation: logErrors(notifyValidation),
};
