import { Link } from 'react-router';
import { LogOut } from 'lucide-react';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import EventSection from '../components/EventSection.jsx';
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

export default function ProfilePage() {
  const { user, sair } = useSession();
  return (
    <>
      <PageHeader titulo={user.nome} subtitulo={user.email} />
      {user.papel === 'estudante' && <MyEvents />}
      <div className="pagina">
        <button type="button" className="botao" onClick={sair}>
          <LogOut aria-hidden="true" />Terminar sessão
        </button>
      </div>
    </>
  );
}
