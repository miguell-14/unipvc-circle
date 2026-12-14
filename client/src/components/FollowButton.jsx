import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';

// "Seguir" ou "A seguir". Só os estudantes seguem organizações.
export default function FollowButton({ organizacao, aSeguir, onChange }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mostrar = useToast();
  const [aEnviar, setAEnviar] = useState(false);

  if (user && user.papel !== 'estudante') return null;

  async function alternar() {
    if (!user) {
      navigate('/entrar', { state: { de: pathname } });
      return;
    }
    setAEnviar(true);
    try {
      onChange(await api(`/organizations/${organizacao._id}/follow`, { metodo: aSeguir ? 'DELETE' : 'PUT' }));
    } catch (erro) {
      mostrar(erro.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <button type="button" className={`botao botao--pequeno ${aSeguir ? '' : 'botao--principal'}`}
      aria-pressed={aSeguir} aria-label={`${aSeguir ? 'Deixar de seguir' : 'Seguir'} ${organizacao.nome}`}
      disabled={aEnviar} onClick={alternar}>
      {aSeguir ? 'A seguir' : 'Seguir'}
    </button>
  );
}
