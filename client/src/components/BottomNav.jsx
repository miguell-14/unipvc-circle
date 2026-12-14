import { NavLink } from 'react-router';
import { CalendarDays, House, LogIn, Megaphone, ShieldCheck, User, Users } from 'lucide-react';
import { useSession } from '../session.jsx';

const AGENDA = { para: '/agenda', texto: 'Agenda', Icone: CalendarDays };
const ORGANIZACOES = { para: '/organizacoes', texto: 'Organizações', Icone: Users };
const PERFIL = { para: '/perfil', texto: 'Perfil', Icone: User };

// Os separadores de cada papel.
const SEPARADORES = {
  estudante: [{ para: '/', texto: 'Feed', Icone: House }, AGENDA, ORGANIZACOES, PERFIL],
  organizacao: [{ para: '/gerir', texto: 'Organização', Icone: Megaphone }, AGENDA, PERFIL],
  admin: [{ para: '/validar', texto: 'Validar', Icone: ShieldCheck }, AGENDA, ORGANIZACOES, PERFIL],
  visitante: [AGENDA, ORGANIZACOES, { para: '/entrar', texto: 'Entrar', Icone: LogIn }],
};

export default function BottomNav() {
  const { user } = useSession();
  return (
    <nav className="nav" aria-label="Navegação principal">
      {SEPARADORES[user?.papel || 'visitante'].map(({ para, texto, Icone }) => (
        // O NavLink põe aria-current="page" no separador ativo; o CSS usa-o.
        // "end": sem ele, "/" ficava ativo em todos os ecrãs.
        <NavLink key={para} to={para} end={para === '/'}>
          <Icone aria-hidden="true" />
          {texto}
        </NavLink>
      ))}
    </nav>
  );
}
