const { Event, Attendance } = require('../models');
const HttpError = require('../utils/httpError');

// Procura um evento. Um id mal formado dá 400 (CastError).
async function findEvent(id) {
  const evento = await Event.findById(id);
  if (!evento) throw new HttpError(404, 'Evento não encontrado.');
  return evento;
}

// Uma organização só mexe nos seus eventos e só envia avisos sobre eles.
function assertOwner(evento, organizacao) {
  if (!evento.organizacao.equals(organizacao._id)) {
    throw new HttpError(403, 'Este evento é de outra organização.');
  }
}

// Passa uma lista de eventos para o formato que a API devolve em todo o lado:
// com a organização preenchida, as contagens e a marcação de quem fez o pedido.
// "user" é o req.user; nas rotas públicas pode não existir.
async function formatEvents(eventos, user) {
  const ids = eventos.map((evento) => evento._id);

  // Três pesquisas para a lista toda, ao mesmo tempo, em vez de três por evento.
  const [, grupos, minhas] = await Promise.all([
    // O "dono" é só o id da conta: serve para o frontend saber se o evento é
    // de quem o está a ver.
    Event.populate(eventos, { path: 'organizacao', select: 'nome tipo logotipo dono' }),
    // Uma linha por evento e tipo: { _id: { evento, tipo }, total }
    Attendance.aggregate([
      { $match: { evento: { $in: ids } } },
      { $group: { _id: { evento: '$evento', tipo: '$tipo' }, total: { $sum: 1 } } },
    ]),
    user ? Attendance.find({ utilizador: user.id, evento: { $in: ids } }) : [],
  ]);

  return eventos.map((evento) => {
    const contagens = { vou: 0, interesse: 0 };
    for (const { _id, total } of grupos) {
      if (_id.evento.equals(evento._id)) contagens[_id.tipo] = total;
    }
    const minha = minhas.find((m) => m.evento.equals(evento._id));
    return { ...evento.toJSON(), contagens, minhaPresenca: minha ? minha.tipo : null };
  });
}

async function formatEvent(evento, user) {
  const [formatado] = await formatEvents([evento], user);
  return formatado;
}

// Uma página de eventos: { eventos, temMais }. Pede um evento a mais do que o
// limite; se ele vier, há mais para carregar, e não é preciso contar todos.
async function listEvents(filtro, { ordem, limite, saltar = 0, user }) {
  const eventos = await Event.find(filtro).sort(ordem).skip(saltar).limit(limite + 1);
  return {
    eventos: await formatEvents(eventos.slice(0, limite), user),
    temMais: eventos.length > limite,
  };
}

module.exports = { findEvent, assertOwner, formatEvents, formatEvent, listEvents };
