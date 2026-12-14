const { readDate, readLimit } = require('./query');

// Uma página de uma lista que cresce com o tempo (comentários, avisos e
// notificações), do mais recente para o mais antigo: { lista, temMais }.
//   const { lista, temMais } = await findPage(Comment, { evento: id }, req.query);
//
// Para pedir os seguintes, o cliente envia em "antes" o createdAt do último que
// tem. Não há páginas numeradas porque, se entretanto chegasse um novo, a
// página 2 repetia o último da página 1.
module.exports = async (Modelo, filtro, query, populate = []) => {
  const antes = readDate(query, 'antes');
  const limite = readLimit(query);

  // Pede um a mais do que o limite. Se ele vier, há mais para carregar, e não é
  // preciso contar todos.
  const lista = await Modelo.find(antes ? { ...filtro, createdAt: { $lt: antes } } : filtro)
    .sort({ createdAt: -1 })
    .limit(limite + 1)
    .populate(populate);
  return { lista: lista.slice(0, limite), temMais: lista.length > limite };
};
