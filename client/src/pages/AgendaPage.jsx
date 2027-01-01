import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { CATEGORIAS, eventState, formatDay, formatWeekday, isMultiDay, startOfDay, toInputDate } from '../format.js';
import { useLoad, useNow } from '../hooks.js';
import { useSocketEvent } from '../realtime.jsx';
import EventSection from '../components/EventSection.jsx';
import LoadMoreButton from '../components/LoadMoreButton.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const DIAS = 14; // quantos dias aparecem na faixa
const LIMITE = 50; // eventos por pedido, o máximo que a API aceita

// "2026-12-17": identifica o dia no endereço.
const dayKey = (data) => toInputDate(data).slice(0, 10);

// Junta os eventos por dia de início: [{ dia, eventos }]. A API já os devolve
// por ordem, por isso basta abrir um grupo novo quando o dia muda.
function groupByDay(eventos) {
  const grupos = [];
  for (const evento of eventos) {
    const dia = startOfDay(evento.inicio).getTime();
    if (grupos.at(-1)?.dia !== dia) grupos.push({ dia, eventos: [] });
    grupos.at(-1).eventos.push(evento);
  }
  return grupos;
}

export default function AgendaPage() {
  const agora = useNow();

  // Os filtros ficam no endereço (/agenda?categoria=festas&dia=2026-12-17):
  // mantêm-se ao voltar atrás e dá para partilhar a lista já filtrada.
  const [params, setParams] = useSearchParams();
  const categoria = params.get('categoria') || '';
  const dias = Array.from({ length: DIAS }, (_, i) => startOfDay(agora, i));
  // Um dia inválido ou que já passou não está na faixa: é como não ter filtro.
  const dia = dias.find((d) => dayKey(d) === params.get('dia'));

  // replace: escolher cinco filtros não obriga a carregar cinco vezes em voltar.
  function filtrar(nome, valor) {
    const novos = new URLSearchParams(params);
    if (valor) novos.set(nome, valor);
    else novos.delete(nome);
    setParams(novos, { replace: true });
  }

  // Ao abrir com um dia já escolhido (por um link ou ao voltar atrás), desliza a
  // faixa até ele; senão podia ficar escondido à direita.
  const faixa = useRef(null);
  useEffect(() => {
    const escolhido = faixa.current.querySelector('[aria-pressed="true"]');
    faixa.current.scrollLeft = escolhido.offsetLeft - 120;
  }, []);

  const query = new URLSearchParams({ limite: LIMITE });
  if (categoria) query.set('categoria', categoria);
  if (dia) {
    query.set('desde', dia.toISOString());
    query.set('ate', startOfDay(dia, 1).toISOString());
  }
  const caminho = `/events?${query}`;
  const { dados, erro, recarregar, setDados } = useLoad(caminho);

  // Foi publicado, alterado ou cancelado um evento que interessa a esta pessoa.
  useSocketEvent('notification:new', recarregar);

  // "agora" muda a cada 30 segundos, por isso um evento que termina sai da
  // lista sozinho, sem novo pedido à API.
  const porTerminar = (dados?.eventos || []).filter((e) => eventState(e, agora) !== 'terminado');
  const verHoje = !dia || dia <= agora;
  const aDecorrer = verHoje ? porTerminar.filter((e) => eventState(e, agora) === 'decorrer') : [];
  // A API devolve tudo o que decorre nesse dia, mesmo que tenha começado antes.
  // Uma festa que começou na véspera e acaba de madrugada conta só para a
  // véspera; um evento de vários dias conta para todos, a não ser que tenha
  // sido cancelado: aí já não acontece em nenhum, e aparece só no dia em que ia
  // começar (sem isto, um cancelado de um mês enchia a agenda todos os dias).
  const seguintes = porTerminar.filter(
    (e) => !aDecorrer.includes(e) &&
      (!dia || new Date(e.inicio) >= dia || (isMultiDay(e) && e.estado !== 'cancelado'))
  );
  const grupos = dia ? [{ dia, eventos: seguintes }] : groupByDay(seguintes);

  let conteudo;
  if (erro) conteudo = <ErrorMessage erro={erro} onRetry={recarregar} />;
  else if (!dados) conteudo = <Loading />;
  else {
    conteudo = (
      <div className="pagina">
        <EventSection titulo="A decorrer agora" eventos={aDecorrer} />
        {grupos.map((grupo) => (
          <EventSection key={grupo.dia} titulo={formatDay(grupo.dia)} eventos={grupo.eventos} />
        ))}
        {aDecorrer.length + seguintes.length === 0 && (
          <Empty titulo={dia ? 'Sem eventos neste dia' : 'Sem eventos marcados'}>
            <p>{dia ? formatDay(dia) : 'Quando um núcleo ou a associação publicar um evento, aparece aqui.'}</p>
            {(dia || categoria) && (
              <button type="button" className="botao" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>
            )}
          </Empty>
        )}
        {dados.temMais && (
          <LoadMoreButton caminho={`${caminho}&pagina=${Math.ceil(dados.eventos.length / LIMITE) + 1}`} setDados={setDados} />
        )}
      </div>
    );
  }

  return (
    <>
      <PageHeader titulo="Agenda" subtitulo="Os eventos de todos os núcleos e da associação" />
      <div ref={faixa} className="faixa" role="group" aria-label="Escolher o dia">
        <button type="button" className="dia" aria-pressed={!dia} onClick={() => filtrar('dia', '')}>Todos</button>
        {dias.map((d) => (
          <button key={dayKey(d)} type="button" className="dia" aria-pressed={d === dia} aria-label={formatDay(d)}
            onClick={() => filtrar('dia', dayKey(d))}>
            {formatWeekday(d)}
            <strong>{d.getDate()}</strong>
          </button>
        ))}
      </div>
      <div className="faixa" role="group" aria-label="Escolher a categoria">
        {[['', 'Todas'], ...Object.entries(CATEGORIAS)].map(([valor, texto]) => (
          <button key={valor} type="button" className="filtro" aria-pressed={valor === categoria}
            onClick={() => filtrar('categoria', valor)}>
            {texto}
          </button>
        ))}
      </div>
      {conteudo}
    </>
  );
}
