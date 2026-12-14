import { initials } from '../format.js';

// Logótipo da organização ou, se não houver, as iniciais.
export default function OrgAvatar({ organizacao, grande = false }) {
  return (
    <span className={`avatar ${grande ? 'avatar--grande' : ''}`} aria-hidden="true">
      {organizacao.logotipo ? <img src={organizacao.logotipo} alt="" /> : initials(organizacao.nome)}
    </span>
  );
}
