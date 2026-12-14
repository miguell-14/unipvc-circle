import EventCard from './EventCard.jsx';

// Um título e os cartões dos eventos. Sem eventos, não aparece nada.
export default function EventSection({ titulo, eventos }) {
  if (eventos.length === 0) return null;
  return (
    <section className="grupo">
      <h2>{titulo}</h2>
      {eventos.map((evento) => <EventCard key={evento._id} evento={evento} />)}
    </section>
  );
}
