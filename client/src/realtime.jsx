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

// Enquanto a página de um evento está aberta, entra na sala dele no servidor,
// para receber os comentários ao vivo. "aoEntrar" corre de cada vez que entra.
export function useEventRoom(id, aoEntrar) {
  const socket = useContext(SocketContext);
  const entrou = useEffectEvent(aoEntrar);

  useEffect(() => {
    if (!socket) return undefined;
    const entrar = () => socket.emit('event:join', id, () => entrou());
    // O servidor esquece as salas quando a ligação cai, por isso é preciso
    // voltar a entrar de cada vez que ela volta.
    socket.on('connect', entrar);
    if (socket.connected) entrar();
    return () => {
      socket.off('connect', entrar);
      socket.emit('event:leave', id);
    };
  }, [socket, id]);
}
