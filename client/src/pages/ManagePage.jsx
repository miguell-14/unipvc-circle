import { Link } from 'react-router';
import { Megaphone, Plus } from 'lucide-react';
import { useLoad } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import Announcements from '../components/Announcements.jsx';
import EventSection from '../components/EventSection.jsx';
import PastEvents from '../components/PastEvents.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import OrganizationForm from '../components/OrganizationForm.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const AVISOS = {
  pendente: {
    titulo: 'À espera de validação.',
    texto: 'Só podes publicar eventos depois de o administrador confirmar a organização. Avisamos-te aqui assim que houver resposta.',
  },
  rejeitada: {
    titulo: 'A organização não foi validada.',
    texto: 'Corrige os dados e guarda, para o administrador a voltar a ver.',
  },
};

// O separador "Organização": o estado da validação, os eventos e os avisos.
export default function ManagePage() {
  const { dados: org, erro, recarregar, setDados } = useLoad('/organizations/mine');
  const eventos = useLoad(org ? `/events?organizacao=${org._id}&limite=50` : null);

  // O administrador decidiu com este ecrã aberto: o aviso e o botão atualizam-se.
  useSocketEvent('notification:new', recarregar);

  // 404: a conta ainda não tem organização. Criá-la é o primeiro passo.
  if (erro?.status === 404) {
    return (
      <>
        <PageHeader titulo="Cria a tua organização" subtitulo="Só falta este passo para pedires a validação" />
        <div className="pagina">
          <OrganizationForm onSave={(nova) => setDados(() => nova)} />
        </div>
      </>
    );
  }
  if (!org) {
    return (
      <>
        <PageHeader titulo="Organização" />
        {erro ? <ErrorMessage erro={erro} onRetry={recarregar} /> : <Loading />}
      </>
    );
  }

  const estado = org.estadoValidacao;
  const aviso = AVISOS[estado]; // as validadas não têm aviso
  const lista = eventos.dados?.eventos;

  return (
    <>
      {/* Só o logótipo e o nome. Os dados da organização editam-se no Perfil. */}
      <PageHeader titulo={org.nome} imagem={<OrgAvatar organizacao={org} />} />
      <div className="pagina">
        {aviso && <p className={`aviso aviso--${estado}`}><strong>{aviso.titulo}</strong> {aviso.texto}</p>}
        {estado === 'rejeitada' && (
          <Link to="/gerir/dados" className="botao botao--principal">Corrigir os dados</Link>
        )}
        {estado === 'pendente' && (
          <button type="button" className="botao botao--principal" disabled><Plus aria-hidden="true" />Criar evento</button>
        )}
        {estado === 'validada' && (
          <div className="acoes">
            <Link to="/gerir/evento/novo" className="botao botao--principal"><Plus aria-hidden="true" />Criar evento</Link>
            <Link to="/gerir/aviso" className="botao"><Megaphone aria-hidden="true" />Enviar aviso</Link>
          </div>
        )}
        {lista && <EventSection titulo="Os teus eventos" eventos={lista} />}
        {lista?.length === 0 && (
          <Empty titulo="Sem eventos marcados">
            <p>Os eventos que publicares aparecem aqui. Depois de terminarem, passam para "Eventos anteriores".</p>
          </Empty>
        )}
        {lista && <PastEvents organizacao={org._id} />}
        {lista && <Announcements filtro={`organizacao=${org._id}`} />}
      </div>
      {eventos.erro && <ErrorMessage erro={eventos.erro} onRetry={eventos.recarregar} />}
      {!lista && !eventos.erro && <Loading />}
    </>
  );
}
