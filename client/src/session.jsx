import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, onSessionExpired, readToken, removeToken, saveToken } from './api.js';
import { clearCache } from './hooks.js';

const SessionContext = createContext(null);

// const { user, iniciar, sair, atualizar } = useSession();
// user: undefined enquanto se confirma o token, null se não houver sessão.
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(() => (readToken() ? undefined : null));
  const [erro, setErro] = useState(null);

  const sair = useCallback(() => {
    removeToken();
    clearCache(); // a próxima pessoa a entrar neste telemóvel não vê os dados desta
    setUser(null);
  }, []);

  // Recebe a resposta do login ou do registo: { token, user }.
  const iniciar = useCallback((resposta) => {
    clearCache();
    saveToken(resposta.token);
    setUser(resposta.user);
  }, []);

  // Depois de editar o perfil: a API devolve o utilizador atualizado.
  const atualizar = useCallback((novo) => setUser(novo), []);

  // Ao abrir a app, pergunta ao servidor se o token guardado ainda serve.
  // Se já tiver expirado, o api.js chama o sair().
  const confirmar = useCallback(() => {
    setErro(null);
    api('/users/me').then(setUser, (e) => {
      if (e.status !== 401) setErro(e);
    });
  }, []);

  useEffect(() => {
    onSessionExpired(sair);
    if (readToken()) confirmar();
  }, [sair, confirmar]);

  return <SessionContext value={{ user, erro, iniciar, sair, confirmar, atualizar }}>{children}</SessionContext>;
}
