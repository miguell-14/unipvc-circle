import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Search } from 'lucide-react';
import { TIPOS } from '../format.js';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import EventSection from '../components/EventSection.jsx';
import FollowButton from '../components/FollowButton.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

// Tira os acentos e passa a minúsculas: assim "nucleo" encontra "Núcleo".
// normalize('NFD') separa cada letra do acento ("ú" fica "u" + "´") e o
// replace apaga os acentos (o intervalo \u0300-\u036f).
function simples(texto = '') {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Separador "Explorar": todas as organizações validadas, com pesquisa pelo
// nome ou pela descrição e um filtro pelo tipo. Como são poucas, a API manda
// a lista toda e a pesquisa é feita aqui, sem pedidos novos a cada letra.
// Ao pesquisar aparecem também os eventos com essa palavra no título (issue
// #2). Esses são muitos mais, por isso a pesquisa é feita na API (?q=).
export default function OrganizationsPage() {
  const { user } = useSession();
  const { dados: organizacoes, erro, recarregar } = useLoad('/organizations');
  // Só os estudantes seguem organizações; para os outros não se pede nada.
  const seguidas = useLoad(user?.papel === 'estudante' ? '/users/me/follows' : null);

  const segue = (org) => seguidas.dados?.some((s) => s._id === org._id) ?? false;
  const atualizar = (org, aSeguir) =>
    seguidas.setDados((atuais = []) => (aSeguir ? [...atuais, org] : atuais.filter((s) => s._id !== org._id)));

  // A pesquisa e o tipo ficam no endereço (/organizacoes?q=byte&tipo=nucleo),
  // como os filtros da Agenda: mantêm-se ao abrir uma organização e voltar.
  const [params, setParams] = useSearchParams();
  const tipo = params.get('tipo') || '';
  // O texto da caixa fica também num estado próprio: o endereço só muda um
  // instante depois e, se a caixa dependesse só dele, ao escrever depressa
  // perdiam-se letras.
  const [pesquisa, setPesquisa] = useState(params.get('q') || '');
  function escrever(texto) {
    setPesquisa(texto);
    filtrar('q', texto);
  }
  function limpar() {
    setPesquisa('');
    setParams({}, { replace: true });
  }
  function filtrar(nome, valor) {
    const novos = new URLSearchParams(params);
    if (valor) novos.set(nome, valor);
    else novos.delete(nome);
    setParams(novos, { replace: true });
  }

  // Para os eventos, espera 300 ms depois da última letra antes de pedir à API:
  // quem escreve "python" faz um pedido e não seis.
  const [termoEventos, setTermoEventos] = useState(pesquisa.trim());
  useEffect(() => {
    const espera = setTimeout(() => setTermoEventos(pesquisa.trim()), 300);
    return () => clearTimeout(espera);
  }, [pesquisa]);
  const comEventos = termoEventos.length >= 2;
  const eventos = useLoad(comEventos ? `/events?q=${encodeURIComponent(termoEventos)}&limite=10` : null);
  // O filtro do tipo vale também para os eventos: "Núcleos" mostra só os deles.
  const eventosVisiveis = (eventos.dados?.eventos || []).filter((e) => !tipo || e.organizacao.tipo === tipo);
  // Ainda a escrever ou à espera da API: não se diz já "nada encontrado".
  const aProcurar = pesquisa.trim() !== termoEventos || (comEventos && !eventos.dados && !eventos.erro);

  const termo = simples(pesquisa.trim());
  const visiveis = organizacoes?.filter((org) =>
    (!tipo || org.tipo === tipo) && (simples(org.nome).includes(termo) || simples(org.descricao).includes(termo)));

  // Espera também pelas seguidas, para os botões não mudarem à frente da pessoa.
  const aEspera = user?.papel === 'estudante' && !seguidas.dados && !seguidas.erro;

  return (
    <>
      <PageHeader titulo="Explorar" subtitulo="Encontra eventos, núcleos e associações" />
      {/* type="search": o teclado do telemóvel mostra "Pesquisar" e há um X para limpar. */}
      <div className="pesquisa">
        <Search aria-hidden="true" />
        <input type="search" value={pesquisa} onChange={(e) => escrever(e.target.value)}
          placeholder="Procurar eventos e organizações" aria-label="Procurar eventos e organizações" enterKeyHint="search" />
      </div>
      <div className="faixa" role="group" aria-label="Escolher o tipo">
        {[['', 'Todas'], ['nucleo', 'Núcleos'], ['associacao', 'Associações']].map(([valor, texto]) => (
          <button key={valor} type="button" className="filtro" aria-pressed={valor === tipo} onClick={() => filtrar('tipo', valor)}>
            {texto}
          </button>
        ))}
      </div>
      {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
      {!erro && (!organizacoes || aEspera) && <Loading />}
      {organizacoes && !aEspera && (
        <div className="pagina">
          <EventSection titulo="Eventos" eventos={termo ? eventosVisiveis : []} />
          {visiveis.length > 0 && (
            <section className="grupo">
              {/* O título só faz falta quando há eventos por cima. */}
              {termo && eventosVisiveis.length > 0 && <h2>Organizações</h2>}
              {visiveis.map((org) => (
                <div key={org._id} className="cartao organizacao">
                  <Link to={`/organizacao/${org._id}`}>
                    <OrgAvatar organizacao={org} />
                    <span><strong>{org.nome}</strong>{TIPOS[org.tipo]}</span>
                  </Link>
                  <FollowButton organizacao={org} aSeguir={segue(org)} onChange={({ aSeguir }) => atualizar(org, aSeguir)} />
                </div>
              ))}
            </section>
          )}
          {organizacoes.length > 0 && visiveis.length === 0 && eventosVisiveis.length === 0 && !aProcurar && (
            <Empty titulo="Nada encontrado">
              <p>{termo ? `Não há eventos nem organizações com "${pesquisa.trim()}".` : 'Não há organizações deste tipo.'} Experimenta outra palavra ou escolhe "Todas".</p>
              <button type="button" className="botao" onClick={limpar}>Limpar a pesquisa</button>
            </Empty>
          )}
          {organizacoes.length === 0 && (
            <Empty titulo="Ainda não há organizações">
              <p>Assim que um núcleo for validado, aparece aqui.</p>
            </Empty>
          )}
        </div>
      )}
    </>
  );
}
