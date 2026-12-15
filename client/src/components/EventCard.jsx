import { Link } from 'react-router';
import { Clock, MapPin } from 'lucide-react';
import { CATEGORIAS, eventState, formatHours, formatMonth } from '../format.js';

const ESTADO = { cancelado: 'Cancelado', terminado: 'Terminado', decorrer: 'A decorrer' };

export function EventTags({ evento, novo = false }) {
  const estado = eventState(evento);
  return (
    <p className="etiquetas">
      <span className={`etiqueta etiqueta--${evento.categoria}`}>{CATEGORIAS[evento.categoria]}</span>
      {ESTADO[estado] && <span className={`etiqueta etiqueta--${estado}`}>{ESTADO[estado]}</span>}
      {novo && <span className="etiqueta etiqueta--novo">Novo</span>}
    </p>
  );
}

// A imagem foi enviada pela app (/api/v1/images/...) ou é um link para outro
// site, que pode deixar de existir. Se não abrir, esconde-se, em vez de
// mostrar o ícone de imagem partida.
export function EventImage({ evento, className }) {
  return (
    <img className={className} src={evento.imagem} alt="" loading="lazy"
      onError={(e) => { e.currentTarget.hidden = true; }} />
  );
}

// Cartão de evento, igual no feed, na agenda e na página da organização.
// Todo o cartão é uma ligação para a página do evento.
export default function EventCard({ evento, novo = false }) {
  const { vou, interesse } = evento.contagens;
  return (
    <Link to={`/evento/${evento._id}`} className={`cartao evento evento--${evento.estado}`}>
      {evento.imagem && <EventImage evento={evento} className="evento-imagem" />}
      <div className="evento-corpo">
        <div className={`data data--${evento.categoria}`}>
          <strong>{new Date(evento.inicio).getDate()}</strong>
          {formatMonth(evento.inicio)}
        </div>
        <div className="evento-texto">
          <EventTags evento={evento} novo={novo} />
          <h3>{evento.titulo}</h3>
          <p className="evento-organizacao">{evento.organizacao.nome}</p>
          <p className="com-icone"><Clock aria-hidden="true" />{formatHours(evento)}</p>
          <p className="com-icone"><MapPin aria-hidden="true" />{evento.local}</p>
          {evento.estado === 'cancelado'
            ? <p className="evento-motivo">{evento.motivoCancelamento}</p>
            : <p className="evento-contagens">{vou} {vou === 1 ? 'vai' : 'vão'} · {interesse} com interesse</p>}
        </div>
      </div>
    </Link>
  );
}
