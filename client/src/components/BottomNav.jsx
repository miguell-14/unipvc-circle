import { NavLink } from 'react-router';
import { Bell, CalendarDays, House, LogIn, Megaphone, ShieldCheck, User, Users } from 'lucide-react';
import { useNotifications } from '../notifications.jsx';
import { useSession } from '../session.jsx';

const AGENDA = { para: '/agenda', texto: 'Agenda', Icone: CalendarDays };
const ORGANIZACOES = { para: '/organizacoes', texto: 'Organizações', Icone: Users };
const PERFIL = { para: '/perfil', texto: 'Perfil', Icone: User };

// Os separadores de cada papel. Cinco não cabem em 360 px, por isso o estudante
// chega às organizações pelo botão no topo do feed.
const SEPARADORES = {
  estudante: [{ para: '/', texto: 'Feed', Icone: House }, AGENDA, { para: '/avisos', texto: 'Avisos', Icone: Bell }, PERFIL],
  organizacao: [{ para: '/gerir', texto: 'Organização', Icone: Megaphone }, AGENDA, PERFIL],
  admin: [{ para: '/validar', texto: 'Validar', Icone: ShieldCheck }, AGENDA, ORGANIZACOES, PERFIL],
  visitante: [AGENDA, ORGANIZACOES, { para: '/entrar', texto: 'Entrar', Icone: LogIn }],
};

// Quantos avisos estão por ler, por cima do ícone.
function UnreadBadge() {
  const naoLidas = useNotifications().dados?.naoLidas;
  if (!naoLidas) return null;
  return <span className="contador">{naoLidas > 99 ? '99+' : naoLidas}<span className="so-leitor"> por ler</span></span>;
}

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
          {para === '/avisos' && <UnreadBadge />}
        </NavLink>
      ))}
    </nav>
  );
}
