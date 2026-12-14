import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import { CalendarDays, MapPin, Pencil } from 'lucide-react';
import { eventState, formatDay, formatHours, TIPOS } from '../format.js';
import { useLoad, useNow } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import AttendanceButtons from '../components/AttendanceButtons.jsx';
import CancelEventDialog from '../components/CancelEventDialog.jsx';
import { EventImage, EventTags } from '../components/EventCard.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader, { BackButton } from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

export default function EventPage() {
  const { id } = useParams();
  const { user } = useSession();
  const { dados: evento, erro, recarregar, setDados } = useLoad(`/events/${id}`);
  const agora = useNow();
  const mostrar = useToast();
  const dialogo = useRef(null);
  // Só para as contas de organização: serve para saber se este evento é delas.
  const { dados: minhaOrg } = useLoad(user?.papel === 'organizacao' ? '/organizations/mine' : null);

  // Se este evento mudar ou for cancelado enquanto está aberto, atualiza-o.
  useSocketEvent('notification:new', ({ referencia }) => {
    if (referencia === id) recarregar();
  });

  if (!evento) {
    return (
      <>
        <PageHeader titulo="Evento" voltar />
        {erro ? <ErrorMessage erro={erro} onRetry={erro.status === 404 ? undefined : recarregar} /> : <Loading />}
      </>
    );
  }

  const { vou, interesse } = evento.contagens;
  const estado = eventState(evento, agora);
  const aberto = estado === 'futuro' || estado === 'decorrer';
  const meu = minhaOrg?._id === evento.organizacao._id;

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

        {evento.descricao && <p className="descricao">{evento.descricao}</p>}

        <Link to={`/organizacao/${evento.organizacao._id}`} className="cartao organizacao">
          <OrgAvatar organizacao={evento.organizacao} />
          <span><strong>{evento.organizacao.nome}</strong>{TIPOS[evento.organizacao.tipo]}</span>
        </Link>

        <p className="contagens">
          <span><strong>{vou}</strong> {vou === 1 ? 'vai' : 'vão'}</span>
          <span><strong>{interesse}</strong> com interesse</span>
        </p>
      </div>

      {aberto && (!user || user.papel === 'estudante') && (
        <AttendanceButtons evento={evento} onChange={(resposta) => setDados((atual) => ({ ...atual, ...resposta }))} />
      )}
      {aberto && meu && (
        <>
          <div className="barra">
            <Link to={`/gerir/evento/${id}`} className="botao"><Pencil aria-hidden="true" />Editar</Link>
            <button type="button" className="botao botao--perigo" onClick={() => dialogo.current.showModal()}>Cancelar evento</button>
          </div>
          <CancelEventDialog ref={dialogo} evento={evento} onCancel={(cancelado) => {
            setDados(() => cancelado);
            mostrar('Evento cancelado. Os avisos foram enviados.');
          }} />
        </>
      )}
    </article>
  );
}
