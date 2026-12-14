import { Link } from 'react-router';
import { LogOut } from 'lucide-react';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import EventCard from '../components/EventCard.jsx';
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
      {GRUPOS.map(({ tipo, titulo }) => {
        const doGrupo = marcacoes.filter((m) => m.tipo === tipo);
        return doGrupo.length > 0 && (
          <section key={tipo} className="grupo">
            <h2>{titulo}</h2>
            {doGrupo.map(({ evento }) => <EventCard key={evento._id} evento={evento} />)}
          </section>
        );
      })}
      {marcacoes.length === 0 && (
        <Empty titulo="Ainda não marcaste eventos">
          <p>Quando marcares "Vou" ou "Tenho interesse", o evento aparece aqui.</p>
          <Link to="/" className="botao botao--principal">Ver o feed</Link>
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
