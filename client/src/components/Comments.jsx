import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { SendHorizontal, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { formatAgo, initials } from '../format.js';
import { useForm } from '../hooks.js';
import { useEventRoom, useSocketEvent } from '../realtime.jsx';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import Field from './Field.jsx';
import LoadMoreButton from './LoadMoreButton.jsx';
import OrgAvatar from './OrgAvatar.jsx';
import { ErrorMessage } from './States.jsx';

// Um comentário. Quando é a organização do evento a responder, aparece o nome
// dela e não o da conta de quem a gere.
function Comment({ comentario, organizacao, agora, onDelete }) {
  const { autor, texto, createdAt } = comentario;
  const daOrganizacao = autor?._id === organizacao.dono;
  const nome = daOrganizacao ? organizacao.nome : autor?.nome || 'Conta apagada';

  return (
    <li className="comentario">
      {daOrganizacao
        ? <OrgAvatar organizacao={organizacao} />
        : <span className="avatar avatar--pessoa" aria-hidden="true">{initials(nome)}</span>}
      <div>
        <p className="comentario-autor">
          <strong>{nome}</strong>
          {daOrganizacao && <span className="etiqueta etiqueta--organizacao">Organização</span>}
          <time dateTime={createdAt}>{formatAgo(createdAt, agora)}</time>
        </p>
        <p className="descricao">{texto}</p>
      </div>
      {onDelete && (
        <button type="button" className="botao-icone" onClick={onDelete} aria-label={`Apagar o comentário de ${nome}`}>
          <Trash2 aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

// Enter envia e Shift+Enter muda de linha, como nas aplicações de mensagens.
function sendOnEnter(e) {
  if (e.key !== 'Enter' || e.shiftKey) return;
  e.preventDefault();
  // Pelo botão: enquanto está a enviar ele fica desativado, e assim carregar
  // duas vezes no Enter não envia o comentário duas vezes.
  if (e.currentTarget.value.trim()) e.currentTarget.form.querySelector('[type="submit"]').click();
}

const isAtBottom = () => window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 50;

// Os comentários de um evento, ao vivo. "comentarios" é a resposta do useLoad,
// que está na página do evento porque ela também mostra quantos são.
export default function Comments({ ref, evento, comentarios, agora }) {
  const { dados, erro, recarregar, setDados } = comentarios;
  const { user } = useSession();
  const { pathname } = useLocation();
  const mostrar = useToast();
  const form = useRef(null);

  // Quem está no fim da lista, ou acabou de comentar, acompanha os comentários
  // novos. Quem está a ler mais acima não é interrompido.
  const irParaOFim = useRef(false);
  useEffect(() => {
    if (irParaOFim.current) window.scrollTo(0, document.documentElement.scrollHeight);
    irParaOFim.current = false;
  });

  function acrescentar(novo, meu = false) {
    irParaOFim.current = meu || isAtBottom();
    setDados((atual) => {
      // Quem escreve recebe o seu comentário duas vezes: na resposta da API e
      // ao vivo, como toda a gente. A segunda não conta.
      if (!atual || atual.comentarios.some((c) => c._id === novo._id)) return atual;
      return { ...atual, comentarios: [...atual.comentarios, novo] };
    });
  }
  const retirar = (id) => setDados((atual) => atual && { ...atual, comentarios: atual.comentarios.filter((c) => c._id !== id) });

  // Ao entrar na sala do evento pede a lista outra vez, para não faltar nenhum
  // que tenha chegado entre o primeiro pedido e a entrada.
  useEventRoom(evento._id, recarregar);
  useSocketEvent('comment:new', (novo) => {
    if (novo.evento === evento._id) acrescentar(novo);
  });
  useSocketEvent('comment:deleted', ({ _id }) => retirar(_id));

  const { enviar, aEnviar, erro: erroEnvio } = useForm(async (corpo) => {
    acrescentar(await api(`/events/${evento._id}/comments`, { metodo: 'POST', corpo }), true);
    form.current.reset();
  });

  // Quem pode apagar é a API que decide; aqui só se escolhe a quem mostrar o botão.
  const podeApagar = ({ autor }) =>
    user && (user.papel === 'admin' || user._id === autor?._id || user._id === evento.organizacao.dono);

  async function apagar({ _id }) {
    if (!window.confirm('Apagar este comentário?')) return;
    try {
      await api(`/comments/${_id}`, { metodo: 'DELETE' });
      retirar(_id);
    } catch (e) {
      mostrar(e.message);
    }
  }

  return (
    <section ref={ref} className="comentarios" aria-labelledby="comentarios-titulo">
      <div className="pagina">
        <h2 id="comentarios-titulo">Comentários</h2>
        {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
        {dados?.temMais && (
          <LoadMoreButton caminho={`/events/${evento._id}/comments?antes=${dados.comentarios[0].createdAt}`}
            setDados={setDados} lista="comentarios" noInicio>
            Ver comentários anteriores
          </LoadMoreButton>
        )}
        {dados?.comentarios.length === 0 && <p className="campo-dica">Ainda não há comentários. As perguntas sobre o evento aparecem aqui.</p>}
        {/* aria-live: os leitores de ecrã leem os comentários que vão chegando. */}
        <ul className="grupo" aria-live="polite">
          {dados?.comentarios.map((comentario) => (
            <Comment key={comentario._id} comentario={comentario} organizacao={evento.organizacao} agora={agora}
              onDelete={podeApagar(comentario) && (() => apagar(comentario))} />
          ))}
        </ul>
      </div>

      {user ? (
        <form ref={form} className="barra comentar" onSubmit={enviar} noValidate>
          <Field rotulo="Escrever um comentário" name="texto" as="textarea" rows={1} placeholder="Escreve um comentário"
            enterKeyHint="send" onKeyDown={sendOnEnter} erro={erroEnvio && (erroEnvio.detalhes?.texto || erroEnvio.message)} />
          <button type="submit" className="botao-redondo" disabled={aEnviar} aria-label="Enviar o comentário">
            <SendHorizontal aria-hidden="true" />
          </button>
        </form>
      ) : (
        <div className="barra">
          <Link to="/entrar" state={{ de: pathname }} className="botao">Inicia sessão para comentar</Link>
        </div>
      )}
    </section>
  );
}
