import { Link } from 'react-router';
import { formatAgo } from '../format.js';
import { useLoad, useNow } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import LoadMoreButton from './LoadMoreButton.jsx';
import { ErrorMessage } from './States.jsx';

// Os últimos avisos de um evento ou de uma organização. Sem avisos (e sem nada em
// "children", que aparece no fim), não mostra nada.
//   <Announcements filtro={`organizacao=${id}`} />
//   <Announcements filtro={`evento=${id}`} semEvento />   // não repete o nome do evento
export default function Announcements({ filtro, semEvento = false, children }) {
  const caminho = `/announcements?${filtro}&limite=3`;
  const { dados, erro, recarregar, setDados } = useLoad(caminho);
  const agora = useNow();

  // A notificação não diz de que evento é o aviso, por isso pede-se a lista.
  useSocketEvent('notification:new', ({ tipo }) => {
    if (tipo === 'aviso') recarregar();
  });

  if (erro) return <ErrorMessage erro={erro} onRetry={recarregar} />;
  if (!dados || (dados.avisos.length === 0 && !children)) return null;

  return (
    <section className="grupo">
      <h2>Avisos</h2>
      {dados.avisos.map(({ _id, texto, createdAt, evento }) => (
        <article key={_id} className="cartao seccao">
          <p className="descricao">{texto}</p>
          <p className="campo-dica">
            <time dateTime={createdAt}>{formatAgo(createdAt, agora)}</time>
            {evento && !semEvento && <> · <Link to={`/evento/${evento._id}`}>{evento.titulo}</Link></>}
          </p>
        </article>
      ))}
      {dados.temMais && (
        <LoadMoreButton caminho={`${caminho}&antes=${dados.avisos.at(-1).createdAt}`} setDados={setDados} lista="avisos">
          Ver avisos anteriores
        </LoadMoreButton>
      )}
      {children}
    </section>
  );
}
