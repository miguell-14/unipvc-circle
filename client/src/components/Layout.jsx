import { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import BottomNav from './BottomNav.jsx';
import { useSocketEvent } from '../realtime.jsx';
import { useToast } from '../toast.jsx';

// Para onde leva cada aviso, conforme o documento a que se refere.
const DESTINOS = {
  Event: (id) => `/evento/${id}`,
  Organization: () => '/gerir', // resultado da validação: só o dono o recebe
};

// O que é comum a todos os ecrãs depois do login: a coluna central, a
// navegação em baixo e os avisos em tempo real.
export default function Layout() {
  const { pathname } = useLocation();
  const navegacao = useNavigationType();
  const mostrar = useToast();

  // Um ecrã novo começa no topo. Ao voltar atrás ('POP') não mexemos: o browser
  // repõe a posição em que a pessoa estava na lista.
  useEffect(() => {
    if (navegacao !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navegacao]);

  useSocketEvent('notification:new', ({ texto, modeloReferencia, referencia }) => {
    mostrar(texto, DESTINOS[modeloReferencia]?.(referencia));
  });

  return (
    <div className="app">
      <main>
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
