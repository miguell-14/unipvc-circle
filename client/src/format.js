// Rótulos e datas a mostrar. A API guarda os valores sem acentos (ver
// docs/modelo-dados.md); os nomes bonitos ficam só aqui.
export const CATEGORIAS = {
  festas: 'Festas',
  desporto: 'Desporto',
  cultura: 'Cultura',
  academico: 'Académico',
};
export const TIPOS = { nucleo: 'Núcleo', associacao: 'Associação' };

const diaLongo = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
const diaSemana = new Intl.DateTimeFormat('pt-PT', { weekday: 'short' });
const mes = new Intl.DateTimeFormat('pt-PT', { month: 'short' });
const hora = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' });

// Meia-noite do dia de "data", mais "dias" dias.
export function startOfDay(data, dias = 0) {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  return d;
}

const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

// "Hoje", "Amanhã" ou "quinta-feira, 17 de dezembro"
export function formatDay(data) {
  if (sameDay(data, new Date())) return 'Hoje';
  if (sameDay(data, startOfDay(new Date(), 1))) return 'Amanhã';
  return diaLongo.format(new Date(data));
}

export const formatWeekday = (data) => diaSemana.format(data).slice(0, 3); // "qui"
export const formatMonth = (data) => mes.format(new Date(data)).replace('.', ''); // "dez"

// Um evento que dura mais de 24 horas, como uma semana académica. Uma festa que
// passa da meia-noite não conta.
export const isMultiDay = ({ inicio, fim }) => new Date(fim) - new Date(inicio) > 24 * 60 * 60 * 1000;

// "21:00 – 00:30". Se durar vários dias, mostra também o dia em que acaba.
export function formatHours(evento) {
  const inicio = hora.format(new Date(evento.inicio));
  const fim = hora.format(new Date(evento.fim));
  return isMultiDay(evento) ? `${inicio} – ${formatDay(evento.fim)}, ${fim}` : `${inicio} – ${fim}`;
}

// Em que ponto está o evento: 'cancelado', 'terminado', 'decorrer' ou 'futuro'.
export function eventState({ estado, inicio, fim }, agora = new Date()) {
  if (estado === 'cancelado') return 'cancelado';
  if (new Date(fim) <= agora) return 'terminado';
  if (new Date(inicio) <= agora) return 'decorrer';
  return 'futuro';
}

// Os campos <input type="datetime-local"> usam "2026-12-17T21:00", na hora do
// telemóvel. A API usa UTC, por isso é preciso converter nos dois sentidos.
export function toInputDate(data) {
  const d = new Date(data);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
export const fromInputDate = (texto) => (texto ? new Date(texto).toISOString() : null);

// Iniciais para quem não tem logótipo: "Núcleo Byte" -> "NB"
export const initials = (nome) =>
  nome.split(' ').filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
