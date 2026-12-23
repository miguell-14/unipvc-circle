import { NavLink, useLocation } from 'react-router';
import { Bell, CalendarDays, House, LogIn, Megaphone, Search, ShieldCheck, User } from 'lucide-react';
import { useLoad } from '../hooks.js';
import { useNotifications } from '../notifications.jsx';
import { useSession } from '../session.jsx';

const AGENDA = { para: '/agenda', texto: 'Agenda', Icone: CalendarDays };
const EXPLORAR = { para: '/organizacoes', texto: 'Explorar', Icone: Search };
const PERFIL = { para: '/perfil', texto: 'Perfil', Icone: User };

// Os separadores de cada papel. O estudante tem cinco: em 360 px ficam com
// 72 px cada, por isso os nomes têm de ser curtos.
const SEPARADORES = {
  estudante: [{ para: '/', texto: 'Feed', Icone: House }, EXPLORAR, AGENDA, { para: '/avisos', texto: 'Avisos', Icone: Bell }, PERFIL],
  organizacao: [{ para: '/gerir', texto: 'Organização', Icone: Megaphone }, AGENDA, PERFIL],
  admin: [{ para: '/validar', texto: 'Validar', Icone: ShieldCheck }, AGENDA, EXPLORAR, PERFIL],
  visitante: [AGENDA, EXPLORAR, { para: '/entrar', texto: 'Entrar', Icone: LogIn }],
};

// Quantos avisos estão por ler, por cima do ícone.
function UnreadBadge() {
  const naoLidas = useNotifications().dados?.naoLidas;
  if (!naoLidas) return null;
  return <span className="contador">{naoLidas > 99 ? '99+' : naoLidas}<span className="so-leitor"> por ler</span></span>;
}

// O ícone do separador Perfil: a fotografia da pessoa ou, numa conta de
// organização, o logótipo. Sem imagem, fica o ícone normal.
function ProfileIcon({ user }) {
  // A organização vem da mesma cache que o Perfil e o "Editar dados" usam.
  // A BottomNav volta a montar este componente a cada mudança de ecrã (key em
  // baixo): lê logo a cache, já com o logótipo novo se tiver sido mudado.
  const org = useLoad(user.papel === 'organizacao' ? '/organizations/mine' : null).dados;
  const imagem = user.papel === 'organizacao' ? org?.logotipo : user.foto;
  if (!imagem) return <User aria-hidden="true" />;
  return <img className="nav-foto" src={imagem} alt="" />;
}

export default function BottomNav() {
  const { user } = useSession();
  const { pathname } = useLocation();
  return (
    <nav className="nav" aria-label="Navegação principal">
      {SEPARADORES[user?.papel || 'visitante'].map(({ para, texto, Icone }) => (
        // O NavLink põe aria-current="page" no separador ativo; o CSS usa-o.
        // "end": sem ele, "/" ficava ativo em todos os ecrãs.
        <NavLink key={para} to={para} end={para === '/'}>
          {para === '/perfil' ? <ProfileIcon key={pathname} user={user} /> : <Icone aria-hidden="true" />}
          {texto}
          {para === '/avisos' && <UnreadBadge />}
        </NavLink>
      ))}
    </nav>
  );
}
