import { Link } from 'react-router';
import { ExternalLink, LogOut, Pencil } from 'lucide-react';
import { TIPOS } from '../format.js';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import EventSection from '../components/EventSection.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const GRUPOS = [
  { tipo: 'vou', titulo: 'Vais a' },
  { tipo: 'interesse', titulo: 'Tens interesse em' },
];

// Os eventos que o estudante marcou e que ainda não terminaram.
function MyEvents() {
  const { dados: marcacoes, erro, recarregar } = useLoad('/users/me/attendances');
  if (erro) return <ErrorMessage erro={erro} onRetry={recarregar} />;
  if (!marcacoes) return <Loading />;

  return (
    <div className="pagina">
      {GRUPOS.map(({ tipo, titulo }) => (
        <EventSection key={tipo} titulo={titulo}
          eventos={marcacoes.filter((m) => m.tipo === tipo).map((m) => m.evento)} />
      ))}
      {marcacoes.length === 0 && (
        <Empty titulo="Ainda não marcaste eventos">
          <p>Quando marcares "Vou" ou "Tenho interesse", o evento aparece aqui.</p>
          <Link to="/agenda" className="botao botao--principal">Ver a agenda</Link>
        </Empty>
      )}
    </div>
  );
}

const ESTADOS = { validada: 'Validada', pendente: 'À espera de validação', rejeitada: 'Não validada' };

// Para uma conta de organização: os dados do núcleo e onde os mudar.
function MyOrganization() {
  const { dados: org, erro, recarregar } = useLoad('/organizations/mine');
  if (erro?.status === 404) return null; // ainda não a criou: o separador Organização trata disso
  if (erro) return <ErrorMessage erro={erro} onRetry={recarregar} />;
  if (!org) return <Loading />;

  return (
    <div className="pagina">
      <section className="cartao perfil">
        <OrgAvatar organizacao={org} grande />
        <div className="perfil-texto">
          <h2>{org.nome}</h2>
          <p>{TIPOS[org.tipo]} · <span className={`situacao situacao--${org.estadoValidacao}`}>{ESTADOS[org.estadoValidacao]}</span></p>
        </div>
        {org.descricao && <p className="descricao">{org.descricao}</p>}
      </section>
      <Link to="/gerir/dados" className="botao"><Pencil aria-hidden="true" />Editar dados da organização</Link>
      <Link to={`/organizacao/${org._id}`} className="botao"><ExternalLink aria-hidden="true" />Ver a página pública</Link>
    </div>
  );
}

export default function ProfilePage() {
  const { user, sair } = useSession();
  return (
    <>
      {/* Numa organização, o nome da conta ("Organização Demo") diz pouco: o título é "Perfil". */}
      <PageHeader titulo={user.papel === 'organizacao' ? 'Perfil' : user.nome} subtitulo={user.email} />
      {user.papel === 'estudante' && <MyEvents />}
      {user.papel === 'organizacao' && <MyOrganization />}
      <div className="pagina">
        <button type="button" className="botao" onClick={sair}>
          <LogOut aria-hidden="true" />Terminar sessão
        </button>
      </div>
    </>
  );
}
