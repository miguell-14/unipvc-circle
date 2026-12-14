import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useLoad } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import EventCard from '../components/EventCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

// Põe os eventos novos no topo, sem repetir os que já lá estão.
function addToTop(novos, atuais) {
  const ids = new Set(novos.map((e) => e._id));
  return [...novos, ...atuais.filter((e) => !ids.has(e._id))];
}

export default function FeedPage() {
  const { user } = useSession();
  const mostrar = useToast();
  const { dados, erro, recarregar, setDados } = useLoad('/feed');
  const [novos, setNovos] = useState([]); // ids dos que chegaram em tempo real
  const [aCarregarMais, setACarregarMais] = useState(false);

  useSocketEvent('event:new', (evento) => {
    setNovos((ids) => [...ids, evento._id]);
    setDados((atual) => atual && { ...atual, eventos: addToTop([evento], atual.eventos) });
  });

  // Se a ligação caiu, o Socket.IO não reenvia o que se perdeu entretanto. Por
  // isso, sempre que liga, pedimos outra vez os mais recentes.
  useSocketEvent('connect', async () => {
    const recentes = await api('/feed').catch(() => null);
    if (recentes) setDados((atual) => atual && { ...atual, eventos: addToTop(recentes.eventos, atual.eventos) });
  });

  // Um evento da lista foi alterado ou cancelado: troca só esse cartão.
  useSocketEvent('notification:new', async ({ tipo, referencia }) => {
    if (tipo !== 'evento_alterado' && tipo !== 'evento_cancelado') return;
    const evento = await api(`/events/${referencia}`).catch(() => null);
    if (!evento) return;
    setDados((atual) => atual && { ...atual, eventos: atual.eventos.map((e) => (e._id === evento._id ? evento : e)) });
  });

  async function carregarMais() {
    setACarregarMais(true);
    try {
      const pagina = await api(`/feed?antes=${dados.eventos.at(-1).createdAt}`);
      setDados((atual) => ({ eventos: [...atual.eventos, ...pagina.eventos], temMais: pagina.temMais }));
    } catch (e) {
      mostrar(e.message);
    } finally {
      setACarregarMais(false);
    }
  }

  let conteudo;
  if (erro) conteudo = <ErrorMessage erro={erro} onRetry={recarregar} />;
  else if (!dados) conteudo = <Loading />;
  else {
    conteudo = (
      <div className="pagina">
        {dados.eventos.map((evento) => (
          <EventCard key={evento._id} evento={evento} novo={novos.includes(evento._id)} />
        ))}
        {dados.temMais && (
          <button type="button" className="botao" disabled={aCarregarMais} onClick={carregarMais}>
            {aCarregarMais ? 'A carregar…' : 'Carregar mais'}
          </button>
        )}
        {dados.eventos.length === 0 && (
          <Empty titulo="O teu feed está vazio">
            <p>Segue um núcleo ou a associação para veres aqui os eventos que publicam.</p>
            <Link to="/organizacoes" className="botao botao--principal">Descobrir organizações</Link>
          </Empty>
        )}
      </div>
    );
  }

  return (
    <>
      <PageHeader titulo={`Olá, ${user.nome.split(' ')[0]}`} subtitulo="Novidades das organizações que segues" />
      {conteudo}
    </>
  );
}
