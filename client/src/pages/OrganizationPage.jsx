import { useParams } from 'react-router';
import { cancelledLast, TIPOS } from '../format.js';
import { useLoad } from '../hooks.js';
import Announcements from '../components/Announcements.jsx';
import EventCard from '../components/EventCard.jsx';
import FollowButton from '../components/FollowButton.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PastEvents from '../components/PastEvents.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

export default function OrganizationPage() {
  const { id } = useParams();
  const { dados: org, erro, recarregar, setDados } = useLoad(`/organizations/${id}`);
  const eventos = useLoad(`/events?organizacao=${id}&limite=50`);

  if (!org) {
    return (
      <>
        <PageHeader titulo="Organização" voltar />
        {erro ? <ErrorMessage erro={erro} onRetry={erro.status === 404 ? undefined : recarregar} /> : <Loading />}
      </>
    );
  }

  return (
    <>
      <PageHeader titulo={org.nome} subtitulo={TIPOS[org.tipo]} voltar />
      <div className="pagina">
        <section className="cartao perfil">
          <OrgAvatar organizacao={org} grande />
          <p className="contagens">
            <span><strong>{org.seguidores}</strong> {org.seguidores === 1 ? 'seguidor' : 'seguidores'}</span>
          </p>
          <FollowButton organizacao={org} aSeguir={org.aSeguir}
            onChange={(resposta) => setDados((atual) => ({ ...atual, ...resposta }))} />
          {org.descricao && <p className="descricao">{org.descricao}</p>}
        </section>

        <h2>Próximos eventos</h2>
        {eventos.dados && cancelledLast(eventos.dados.eventos).map((evento) => <EventCard key={evento._id} evento={evento} />)}
        {eventos.dados?.eventos.length === 0 && (
          <Empty titulo="Sem eventos marcados">
            <p>Quando esta organização publicar um evento, aparece aqui.</p>
          </Empty>
        )}
        {eventos.dados && <PastEvents organizacao={id} />}
        {eventos.dados && <Announcements filtro={`organizacao=${id}`} />}
      </div>
      {eventos.erro && <ErrorMessage erro={eventos.erro} onRetry={eventos.recarregar} />}
      {!eventos.dados && !eventos.erro && <Loading />}
    </>
  );
}
