import { createContext, useContext, useEffect, useEffectEvent, useState } from 'react';
import { io } from 'socket.io-client';
import { readToken } from './api.js';
import { useSession } from './session.jsx';

const SocketContext = createContext(null);

// Abre a ligação Socket.IO quando alguém inicia sessão e fecha-a ao sair.
// Se a rede falhar, o Socket.IO volta a ligar sozinho.
export function RealtimeProvider({ children }) {
  const id = useSession().user?._id;
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!id) return undefined;
    const novo = io({ auth: { token: readToken() } });
    setSocket(novo);
    return () => {
      novo.close();
      setSocket(null);
    };
  }, [id]);

  return <SocketContext value={socket}>{children}</SocketContext>;
}

// Corre "fn" sempre que chega o evento "nome":
//   useSocketEvent('event:new', (evento) => { ... });
export function useSocketEvent(nome, fn) {
  const socket = useContext(SocketContext);
  // O useEffectEvent dá sempre a versão mais recente de "fn", sem ser preciso
  // desligar e voltar a ligar o "ouvinte" cada vez que o componente se redesenha.
  const ouvir = useEffectEvent(fn);

  useEffect(() => {
    if (!socket) return undefined;
    const receber = (dados) => ouvir(dados);
    socket.on(nome, receber);
    return () => socket.off(nome, receber);
  }, [socket, nome]);
}
