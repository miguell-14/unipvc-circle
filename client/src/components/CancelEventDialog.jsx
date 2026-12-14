import { api } from '../api.js';
import { useForm } from '../hooks.js';
import Field, { FormError } from './Field.jsx';

// Pergunta o motivo antes de cancelar. É um <dialog> do próprio browser: prende
// o foco, escurece o resto e fecha com Esc. Abre-se com ref.current.showModal().
export default function CancelEventDialog({ ref, evento, onCancel }) {
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    onCancel(await api(`/events/${evento._id}/cancel`, { metodo: 'POST', corpo: dados }));
  });

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="dialogo-titulo">
      <form onSubmit={enviar} noValidate>
        <h2 id="dialogo-titulo">Cancelar este evento?</h2>
        <p>O evento continua visível, marcado como cancelado. Os teus seguidores e quem o marcou recebem o motivo. Não dá para voltar atrás.</p>
        <Field rotulo="Motivo" name="motivoCancelamento" as="textarea" rows={3} erro={erro?.detalhes?.motivoCancelamento} />
        <FormError erro={erro} />
        <div className="acoes">
          <button type="button" className="botao" onClick={() => ref.current.close()}>Voltar</button>
          <button type="submit" className="botao botao--perigo" disabled={aEnviar}>Cancelar evento</button>
        </div>
      </form>
    </dialog>
  );
}
