import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { FormError } from './Field.jsx';

// Confirma antes de apagar um evento. A página só mostra o
// botão enquanto ninguém o marcou nem comentou; se entretanto houver alguém
// (ou um aviso), a API responde 409 e a mensagem aparece aqui.
// Abre-se com ref.current.showModal(), como o CancelEventDialog.
export default function DeleteEventDialog({ ref, evento, onDelete }) {
  const { enviar, aEnviar, erro } = useForm(async () => {
    await api(`/events/${evento._id}`, { metodo: 'DELETE' });
    onDelete();
  });

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="apagar-titulo">
      <form onSubmit={enviar} noValidate>
        <h2 id="apagar-titulo">Apagar este evento?</h2>
        <p>Ainda ninguém o marcou nem comentou, por isso podes apagá-lo. Desaparece da agenda, do feed e das notificações. Não dá para voltar atrás.</p>
        <FormError erro={erro} />
        <div className="acoes">
          <button type="button" className="botao" onClick={() => ref.current.close()}>Voltar</button>
          <button type="submit" className="botao botao--perigo" disabled={aEnviar}>Apagar evento</button>
        </div>
      </form>
    </dialog>
  );
}
