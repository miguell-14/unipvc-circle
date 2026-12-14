import { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import BottomNav from './BottomNav.jsx';
import { NotificationsProvider } from '../notifications.jsx';

// O que é comum a todos os ecrãs depois do login: a coluna central, a
// navegação em baixo e as notificações em tempo real.
export default function Layout() {
  const { pathname } = useLocation();
  const navegacao = useNavigationType();

  // Um ecrã novo começa no topo. Ao voltar atrás ('POP') não mexemos: o browser
  // repõe a posição em que a pessoa estava na lista.
  useEffect(() => {
    if (navegacao !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navegacao]);

  // O NotificationsProvider está aqui, e não no main.jsx com os outros, porque o
  // login fica fora do Layout: quem entra a seguir começa com a lista vazia e
  // nunca vê as notificações da conta anterior.
  return (
    <NotificationsProvider>
      <div className="app">
        <main>
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </NotificationsProvider>
  );
}
