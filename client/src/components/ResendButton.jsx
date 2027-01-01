import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../toast.jsx';

// Botão para pedir outra vez um email (o de confirmação ou o de repor a
// palavra-passe). A API responde 204 quer envie quer não (por exemplo, se o
// último foi há menos de um minuto), por isso a mensagem não promete nada.
//   <ResendButton caminho="/auth/confirm/resend" email={email}>Enviar outra vez</ResendButton>
export default function ResendButton({ caminho, email, children }) {
  const mostrar = useToast();
  const [aEnviar, setAEnviar] = useState(false);

  async function reenviar() {
    setAEnviar(true);
    try {
      await api(caminho, { metodo: 'POST', corpo: { email } });
      mostrar('Pedido feito. Se não chegar, espera um minuto antes de pedir outra vez.');
    } catch (erro) {
      mostrar(erro.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <button type="button" className="ligacao" onClick={reenviar} disabled={aEnviar}>
      {aEnviar ? 'A enviar…' : children}
    </button>
  );
}
