import { useLoad } from '../hooks.js';
import EventSection from './EventSection.jsx';
import LoadMoreButton from './LoadMoreButton.jsx';

const LIMITE = 10;

// "Eventos anteriores" de uma organização: os que já terminaram, do mais
// recente para o mais antigo, 10 de cada vez. Sem nenhum (ou se o pedido
// falhar), não aparece nada: é informação extra e não vale um erro no ecrã.
export default function PastEvents({ organizacao }) {
  const caminho = `/events?organizacao=${organizacao}&anteriores=true&limite=${LIMITE}`;
  const { dados, setDados } = useLoad(caminho);
  if (!dados?.eventos.length) return null;

  return (
    <>
      <EventSection titulo="Eventos anteriores" eventos={dados.eventos} />
      {dados.temMais && (
        <LoadMoreButton caminho={`${caminho}&pagina=${Math.ceil(dados.eventos.length / LIMITE) + 1}`} setDados={setDados} />
      )}
    </>
  );
}
