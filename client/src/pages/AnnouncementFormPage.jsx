import { useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import { useForm, useLoad } from '../hooks.js';
import { useToast } from '../toast.jsx';
import Field, { FormError } from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

// /gerir/aviso envia um aviso geral; /gerir/evento/:id/aviso envia um aviso sobre
// esse evento. Quem recebe não é o mesmo, por isso está escrito no formulário.
export default function AnnouncementFormPage() {
  const { id } = useParams();
  const { dados: evento, erro: erroEvento, recarregar } = useLoad(id ? `/events/${id}` : null);
  const navigate = useNavigate();
  const mostrar = useToast();

  const { enviar, aEnviar, erro } = useForm(async ({ texto }) => {
    const aviso = await api('/announcements', { metodo: 'POST', corpo: { texto, evento: id } });
    mostrar('Aviso enviado.');
    // replace: o botão de voltar não regressa ao formulário já enviado.
    navigate(`/aviso/${aviso._id}`, { replace: true });
  });

  return (
    <>
      <PageHeader titulo="Enviar aviso" subtitulo={id ? evento?.titulo : 'Aviso geral'} voltar />
      {erroEvento && <ErrorMessage erro={erroEvento} onRetry={recarregar} />}
      {id && !evento && !erroEvento && <Loading />}
      {(!id || evento) && (
        <div className="pagina">
          <form className="cartao seccao" onSubmit={enviar} noValidate>
            <p>
              {id
                ? 'Recebem-no os teus seguidores e quem marcou "Vou" ou "Tenho interesse" neste evento.'
                : 'Recebem-no todos os teus seguidores. Se for só sobre um evento, envia-o a partir da página dele.'}
            </p>
            <Field rotulo="Mensagem" name="texto" as="textarea" rows={5}
              dica="Até 1000 caracteres. Depois de enviado, não dá para alterar." erro={erro?.detalhes?.texto} />
            <FormError erro={erro} />
            <button type="submit" className="botao botao--principal" disabled={aEnviar}>Enviar aviso</button>
          </form>
        </div>
      )}
    </>
  );
}
