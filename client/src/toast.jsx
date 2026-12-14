import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router';

const ToastContext = createContext(null);

// Mensagem curta que aparece por cima da navegação e desaparece sozinha.
//   const mostrar = useToast();
//   mostrar('Evento publicado.');
//   mostrar('Núcleo Byte publicou: ...', '/evento/123');   // com ligação
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const mostrar = useCallback((texto, para) => setToast({ texto, para }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(id);
  }, [toast]);

  return (
    <ToastContext value={mostrar}>
      {children}
      {/* role="status": os leitores de ecrã leem a mensagem quando aparece. */}
      <div className="toast-zona" role="status">
        {toast && (
          <div className="toast">
            <span>{toast.texto}</span>
            {toast.para && <Link to={toast.para} onClick={() => setToast(null)}>Ver</Link>}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
