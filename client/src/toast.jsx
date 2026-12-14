import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { X } from 'lucide-react';

const ToastContext = createContext(null);

// Mensagem curta no topo do ecrã, que desaparece sozinha. Está em cima porque os
// botões importantes ("Vou", "Guardar") ficam em baixo e o aviso tapava-os.
//   const mostrar = useToast();
//   mostrar('Evento publicado.');
//   mostrar('Núcleo Byte publicou: ...', '/evento/123');   // com ligação
// "aoAbrir" é opcional e corre quando a pessoa toca em "Ver".
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const mostrar = useCallback((texto, para, aoAbrir) => setToast({ texto, para, aoAbrir }), []);
  const fechar = () => setToast(null);

  useEffect(() => {
    if (!toast) return undefined;
    // Os que têm ligação ficam mais tempo, para a pessoa poder tocar em "Ver".
    const id = setTimeout(fechar, toast.para ? 6000 : 4000);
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
            {toast.para && <Link to={toast.para} onClick={() => { toast.aoAbrir?.(); fechar(); }}>Ver</Link>}
            <button type="button" onClick={fechar} aria-label="Fechar o aviso"><X aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
