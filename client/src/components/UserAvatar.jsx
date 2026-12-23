import { initials } from '../format.js';

// Fotografia de perfil de uma pessoa ou, se não houver, as iniciais (em azul
// claro, para se distinguir do logótipo das organizações).
export default function UserAvatar({ user, grande = false }) {
  return (
    <span className={`avatar avatar--pessoa ${grande ? 'avatar--grande' : ''}`} aria-hidden="true">
      {user?.foto ? <img src={user.foto} alt="" /> : initials(user?.nome || '?')}
    </span>
  );
}
