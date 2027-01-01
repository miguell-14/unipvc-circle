import { useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CalendarDays, MapPin, Megaphone, Pencil } from 'lucide-react';
import { eventState, formatDay, formatHours, TIPOS } from '../format.js';
import { useLoad, useNow } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import Announcements from '../components/Announcements.jsx';
import Attendees from '../components/Attendees.jsx';
import AttendanceButtons from '../components/AttendanceButtons.jsx';
import CancelEventDialog from '../components/CancelEventDialog.jsx';
import Comments from '../components/Comments.jsx';
import DeleteEventDialog from '../components/DeleteEventDialog.jsx';
import { EventImage, EventTags } from '../components/EventCard.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader, { BackButton } from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

// "1 comentário", "5 comentários" ou "20+ comentários", se ainda houver mais.
function CommentCount({ comentarios, temMais }) {
  const total = comentarios.length;
  return <><strong>{total}{temMais && '+'}</strong> {total === 1 ? 'comentário' : 'comentários'}</>;
}

export default function EventPage() {
  const { id } = useParams();
  const { user } = useSession();
  const { dados: evento, erro, recarregar, setDados } = useLoad(`/events/${id}`);
  const comentarios = useLoad(`/events/${id}/comments`);
  const agora = useNow();
  const mostrar = useToast();
  const navigate = useNavigate();
  const dialogo = useRef(null);
  const dialogoApagar = useRef(null);
  const seccaoComentarios = useRef(null);

  // Se este evento mudar ou for cancelado enquanto está aberto, atualiza-o.
  useSocketEvent('notification:new', ({ referencia }) => {
    if (referencia === id) recarregar();
  });
  // Alguém marcou ou desmarcou "Vou" ou "Tenho interesse": só mudam os números.
  useSocketEvent('attendance:update', ({ evento: outro, contagens }) => {
    if (outro === id) setDados((atual) => atual && { ...atual, contagens });
  });

  if (!evento) {
    return (
      <>
        <PageHeader titulo="Evento" voltar />
        {erro ? <ErrorMessage erro={erro} onRetry={erro.status === 404 ? undefined : recarregar} /> : <Loading />}
      </>
    );
  }

  const estado = eventState(evento, agora);
  const aberto = estado === 'futuro' || estado === 'decorrer';
  const meu = evento.organizacao.dono === user?._id;
  // Apagar só aparece enquanto o evento não chegou a ninguém (ver DELETE
  // /events/:id). Os avisos não se sabem aqui: se houver, a API diz que não.
  const ninguem = evento.contagens.vou + evento.contagens.interesse === 0 &&
    comentarios.dados?.comentarios.length === 0;

  return (
    <article className="detalhe">
      <div className={`detalhe-capa data--${evento.categoria}`}>
        <BackButton />
        {evento.imagem && <EventImage evento={evento} />}
      </div>

      <div className="pagina">
        <div>
          <EventTags evento={evento} />
          <h1>{evento.titulo}</h1>
        </div>

        {estado === 'cancelado' && (
          <p className="aviso aviso--erro"><strong>Evento cancelado.</strong> {evento.motivoCancelamento}</p>
        )}
        {estado === 'terminado' && <p className="aviso">Este evento já terminou.</p>}

        <ul className="factos">
          <li>
            <CalendarDays aria-hidden="true" />
            <span><strong>{formatDay(evento.inicio)}</strong>{formatHours(evento)}</span>
          </li>
          <li>
            <MapPin aria-hidden="true" />
            <span><strong>{evento.local}</strong></span>
          </li>
        </ul>

        {/* Antes da descrição: um aviso pode dizer que a sala ou a hora mudou. */}
        <Announcements filtro={`evento=${id}`} semEvento />

        {evento.descricao && <p className="descricao">{evento.descricao}</p>}

        <Link to={`/organizacao/${evento.organizacao._id}`} className="cartao organizacao">
          <OrgAvatar organizacao={evento.organizacao} />
          <span><strong>{evento.organizacao.nome}</strong>{TIPOS[evento.organizacao.tipo]}</span>
        </Link>

        <p className="contagens">
          <Attendees evento={evento} />
          {comentarios.dados && (
            <button type="button" onClick={() => seccaoComentarios.current.scrollIntoView()}>
              <CommentCount {...comentarios.dados} />
            </button>
          )}
        </p>
        {/* Fica aqui e não na barra de baixo: é raro e, com mais um botão, a
            barra ocupava três linhas do ecrã do telemóvel. */}
        {meu && ninguem && (
          <p className="apagar">
            <button type="button" onClick={() => dialogoApagar.current.showModal()}>Apagar o evento</button>
          </p>
        )}
      </div>

      {aberto && (!user || user.papel === 'estudante') && (
        <AttendanceButtons evento={evento} onChange={(resposta) => setDados((atual) => ({ ...atual, ...resposta }))} />
      )}
      {/* As ações da organização dona, juntas em baixo. Um aviso também se pode
          enviar sobre um evento cancelado ou terminado (por exemplo, para explicar
          o cancelamento); editar e cancelar, só enquanto está aberto. */}
      {meu && (
        <div className="barra barra--dona">
          <Link to={`/gerir/evento/${id}/aviso`} className="botao"><Megaphone aria-hidden="true" />Enviar aviso</Link>
          {aberto && <Link to={`/gerir/evento/${id}`} className="botao"><Pencil aria-hidden="true" />Editar</Link>}
          {aberto && <button type="button" className="botao botao--perigo" onClick={() => dialogo.current.showModal()}>Cancelar evento</button>}
        </div>
      )}
      {meu && ninguem && (
        <DeleteEventDialog ref={dialogoApagar} evento={evento} onDelete={() => {
          mostrar('Evento apagado.');
          navigate('/gerir', { replace: true });
        }} />
      )}
      {aberto && meu && (
        <>
          <CancelEventDialog ref={dialogo} evento={evento} onCancel={(cancelado) => {
            setDados(() => cancelado);
            mostrar('Evento cancelado. Os avisos foram enviados.');
          }} />
        </>
      )}

      <Comments ref={seccaoComentarios} evento={evento} comentarios={comentarios} agora={agora} />
    </article>
  );
}
