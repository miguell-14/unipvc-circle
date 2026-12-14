import { createContext, useContext } from 'react';
import { useLocation } from 'react-router';
import { api } from './api.js';
import { useLoad } from './hooks.js';
import { useSocketEvent } from './realtime.jsx';
import { useSession } from './session.jsx';
import { useToast } from './toast.jsx';

const NotificationsContext = createContext(null);

// As notificações do estudante. A lista aparece no separador "Avisos" e o número
// das que estão por ler aparece na navegação, em todos os ecrãs. Como vêm as
// duas coisas daqui, estão sempre de acordo.
//   const { dados, marcarLida } = useNotifications();
// "dados" é a resposta da API: { notificacoes, temMais, naoLidas }.
export const useNotifications = () => useContext(NotificationsContext);

// Para onde leva cada notificação, conforme o documento a que se refere.
const DESTINOS = {
  Event: (id) => `/evento/${id}`,
  Announcement: (id) => `/aviso/${id}`,
  Organization: () => '/gerir', // resultado da validação: só o dono o recebe
};
export const linkTo = ({ modeloReferencia, referencia }) => DESTINOS[modeloReferencia](referencia);

export function NotificationsProvider({ children }) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const mostrar = useToast();
  // Só os estudantes têm o separador; para os outros não se pede nada.
  const lista = useLoad(user?.papel === 'estudante' ? '/notifications' : null);
  const { setDados, recarregar } = lista;

  // Muda logo no ecrã, sem esperar pela resposta. Se faltar a rede, o número
  // certo volta a vir da API quando houver ligação (ver o "connect", em baixo).
  function marcarLida({ _id }) {
    setDados((atual) => {
      const porLer = atual?.notificacoes.some((n) => n._id === _id && !n.lida);
      if (!porLer) return atual;
      return {
        ...atual,
        naoLidas: atual.naoLidas - 1,
        notificacoes: atual.notificacoes.map((n) => (n._id === _id ? { ...n, lida: true } : n)),
      };
    });
    api(`/notifications/${_id}/read`, { metodo: 'PATCH' }).catch(() => {});
  }

  async function marcarTodas() {
    try {
      await api('/notifications/read-all', { metodo: 'PATCH' });
      recarregar();
    } catch (erro) {
      mostrar(erro.message);
    }
  }

  // Chegou uma: entra no topo da lista, o número sobe e aparece uma mensagem. Na
  // própria lista a mensagem não faz falta, e tapava o botão "Marcar todas".
  useSocketEvent('notification:new', (nova) => {
    setDados((atual) => {
      // Se a lista foi pedida no mesmo instante, pode já a trazer.
      if (!atual || atual.notificacoes.some((n) => n._id === nova._id)) return atual;
      return { ...atual, naoLidas: atual.naoLidas + 1, notificacoes: [nova, ...atual.notificacoes] };
    });
    if (pathname !== '/avisos') mostrar(nova.texto, linkTo(nova), () => marcarLida(nova));
  });

  // O Socket.IO não reenvia o que se perdeu enquanto a ligação esteve em baixo.
  useSocketEvent('connect', recarregar);

  return <NotificationsContext value={{ ...lista, marcarLida, marcarTodas }}>{children}</NotificationsContext>;
}
