// Rótulos e datas a mostrar. A API guarda os valores sem acentos e em minúsculas
// ("academico"); os nomes bonitos ficam só aqui.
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
const diaMes = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long' });
const haQuanto = new Intl.RelativeTimeFormat('pt-PT', { numeric: 'auto', style: 'short' });

const MINUTO = 60 * 1000;
const DIA = 24 * 60 * MINUTO;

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
export const isMultiDay = ({ inicio, fim }) => new Date(fim) - new Date(inicio) > DIA;

// A mesma lista com os eventos cancelados no fim. Os outros ficam pela ordem em
// que vieram da API. Só muda o que se mostra: o "Carregar mais" continua a usar
// a ordem original para saber de onde continuar.
export const cancelledLast = (eventos) => [
  ...eventos.filter((e) => e.estado !== 'cancelado'),
  ...eventos.filter((e) => e.estado === 'cancelado'),
];

// "21:00 – 00:30". Se durar vários dias, mostra também o dia em que acaba.
export function formatHours(evento) {
  const inicio = hora.format(new Date(evento.inicio));
  const fim = hora.format(new Date(evento.fim));
  return isMultiDay(evento) ? `${inicio} – ${formatDay(evento.fim)}, ${fim}` : `${inicio} – ${fim}`;
}

// Há quanto tempo foi: "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" e, ao
// fim de uma semana, "14 de dezembro".
export function formatAgo(data, agora = new Date()) {
  const minutos = Math.floor((agora - new Date(data)) / MINUTO);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return haQuanto.format(-minutos, 'minute');
  if (minutos < 24 * 60) return haQuanto.format(-Math.floor(minutos / 60), 'hour');
  // A partir daqui conta o calendário, e não as horas que passaram: 30 horas
  // antes das 5 da manhã já foi anteontem.
  const dias = Math.round((startOfDay(agora) - startOfDay(data)) / DIA);
  return dias < 7 ? haQuanto.format(-dias, 'day') : diaMes.format(new Date(data));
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

// Iniciais para quem não tem imagem: "Núcleo Byte" -> "NB". Salta as palavras
// curtas ("de", "da"), a não ser que o nome só tenha dessas ("Zé").
export function initials(nome) {
  const palavras = nome.split(' ');
  const compridas = palavras.filter((p) => p.length > 2);
  return (compridas.length > 0 ? compridas : palavras).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}
