import { cancelledLast } from '../format.js';
import EventCard from './EventCard.jsx';

// Um título e os cartões dos eventos, com os cancelados no fim. Sem eventos,
// não aparece nada.
export default function EventSection({ titulo, eventos }) {
  if (eventos.length === 0) return null;
  return (
    <section className="grupo">
      <h2>{titulo}</h2>
      {cancelledLast(eventos).map((evento) => <EventCard key={evento._id} evento={evento} />)}
    </section>
  );
}
