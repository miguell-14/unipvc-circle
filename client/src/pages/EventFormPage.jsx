import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import { CATEGORIAS, fromInputDate, toInputDate } from '../format.js';
import { useForm, useGoBack, useLoad } from '../hooks.js';
import { useToast } from '../toast.jsx';
import { EventImage } from '../components/EventCard.jsx';
import Field, { FormError } from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

const DUAS_HORAS = 2 * 60 * 60 * 1000;

// Depois de escolher o início, propõe o fim duas horas mais tarde, se ainda não
// houver fim ou se ficou antes do início. As datas dos campos comparam-se como
// texto porque vão do ano para o minuto ("2026-12-17T21:00").
function suggestEnd(e) {
  const { inicio, fim } = e.target.form.elements;
  if (inicio.value && fim.value <= inicio.value) {
    fim.value = toInputDate(new Date(inicio.value).getTime() + DUAS_HORAS);
  }
}

function EventForm({ evento, onSave }) {
  const [imagem, setImagem] = useState(evento?.imagem);
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    const corpo = { ...dados, inicio: fromInputDate(dados.inicio), fim: fromInputDate(dados.fim) };
    onSave(evento
      ? await api(`/events/${evento._id}`, { metodo: 'PATCH', corpo })
      : await api('/events', { metodo: 'POST', corpo }));
  });
  const erros = erro?.detalhes || {};

  // Os valores iniciais vêm do evento; a partir daí são os próprios campos que
  // guardam o que a pessoa escreve (defaultValue, e não value).
  return (
    <form onSubmit={enviar} noValidate>
      <section className="cartao seccao">
        <h2>O evento</h2>
        <Field rotulo="Título" name="titulo" defaultValue={evento?.titulo} erro={erros.titulo} />
        <Field rotulo="Descrição (opcional)" name="descricao" as="textarea" rows={4} defaultValue={evento?.descricao} erro={erros.descricao} />
        <Field rotulo="Categoria" name="categoria" as="select" defaultValue={evento?.categoria || ''} erro={erros.categoria}>
          <option value="" disabled>Escolhe uma categoria</option>
          {Object.entries(CATEGORIAS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </Field>
      </section>

      <section className="cartao seccao">
        <h2>Quando e onde</h2>
        {evento && <p className="aviso">Se mudares a data ou o local, quem marcou "Vou" ou "Tenho interesse" é avisado.</p>}
        <Field rotulo="Início" name="inicio" type="datetime-local" onBlur={suggestEnd}
          defaultValue={evento && toInputDate(evento.inicio)} erro={erros.inicio} />
        <Field rotulo="Fim" name="fim" type="datetime-local"
          defaultValue={evento && toInputDate(evento.fim)} erro={erros.fim} />
        <Field rotulo="Local" name="local" defaultValue={evento?.local} erro={erros.local} />
      </section>

      <section className="cartao seccao">
        <h2>Imagem</h2>
        <Field rotulo="Link da imagem (opcional)" name="imagem" type="url" placeholder="https://" defaultValue={evento?.imagem}
          onBlur={(e) => setImagem(e.target.value.trim())}
          dica="Se o link funcionar, a imagem aparece aqui em baixo." erro={erros.imagem} />
        {/* key: com outro link é outra imagem, e o erro da anterior não conta. */}
        {imagem && <EventImage key={imagem} evento={{ imagem }} className="previa" />}
      </section>

      <FormError erro={erro} />
      <button type="submit" className="botao botao--principal" disabled={aEnviar}>
        {evento ? 'Guardar alterações' : 'Publicar evento'}
      </button>
    </form>
  );
}

// /gerir/evento/novo cria um evento; /gerir/evento/:id edita um que já existe.
export default function EventFormPage() {
  const { id } = useParams();
  const { dados: evento, erro, recarregar, setDados } = useLoad(id ? `/events/${id}` : null);
  const navigate = useNavigate();
  const voltar = useGoBack();
  const mostrar = useToast();

  function guardar(guardado) {
    if (id) {
      setDados(() => guardado); // a página do evento já abre com os dados novos
      mostrar('Alterações guardadas.');
      voltar();
    } else {
      mostrar('Evento publicado.');
      // replace: o botão de voltar não regressa ao formulário já enviado.
      navigate(`/evento/${guardado._id}`, { replace: true });
    }
  }

  return (
    <>
      <PageHeader titulo={id ? 'Editar evento' : 'Novo evento'} voltar />
      {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
      {id && !evento && !erro && <Loading />}
      {(!id || evento) && <div className="pagina"><EventForm evento={evento} onSave={guardar} /></div>}
    </>
  );
}
