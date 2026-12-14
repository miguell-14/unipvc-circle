import { Link, useParams } from 'react-router';
import { formatAgo } from '../format.js';
import { useLoad, useNow } from '../hooks.js';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

// Um aviso, com o texto completo: na notificação só cabe o início.
export default function AnnouncementPage() {
  const { id } = useParams();
  const { dados: aviso, erro, recarregar } = useLoad(`/announcements/${id}`);
  const agora = useNow();

  if (!aviso) {
    return (
      <>
        <PageHeader titulo="Aviso" voltar />
        {erro ? <ErrorMessage erro={erro} onRetry={erro.status === 404 ? undefined : recarregar} /> : <Loading />}
      </>
    );
  }

  const { organizacao, evento, texto, createdAt } = aviso;
  return (
    <>
      <PageHeader titulo="Aviso" subtitulo={evento?.titulo} voltar />
      <div className="pagina">
        <article className="cartao">
          <Link to={`/organizacao/${organizacao._id}`} className="organizacao">
            <OrgAvatar organizacao={organizacao} />
            <span><strong>{organizacao.nome}</strong><time dateTime={createdAt}>{formatAgo(createdAt, agora)}</time></span>
          </Link>
          <p className="descricao aviso-texto">{texto}</p>
        </article>
        {evento && <Link to={`/evento/${evento._id}`} className="botao botao--principal">Ver o evento</Link>}
      </div>
    </>
  );
}
