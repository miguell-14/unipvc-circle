import { useState } from 'react';
import { api } from '../api.js';
import { TIPOS } from '../format.js';
import { useLoad } from '../hooks.js';
import { useToast } from '../toast.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const ESTADOS = { pendente: 'Pendentes', validada: 'Validadas', rejeitada: 'Rejeitadas' };

// Uma organização, com os botões para decidir.
function Request({ org, onDecide }) {
  const mostrar = useToast();
  const [aEnviar, setAEnviar] = useState(false);

  async function decidir(estado) {
    setAEnviar(true);
    try {
      await api(`/organizations/${org._id}/validation`, { metodo: 'PATCH', corpo: { estado } });
      mostrar(`${org.nome}: ${estado}.`);
      onDecide();
    } catch (erro) {
      mostrar(erro.message);
      setAEnviar(false);
    }
  }

  return (
    <article className="cartao seccao">
      <div className="pedido">
        <OrgAvatar organizacao={org} />
        <div>
          <h2>{org.nome}</h2>
          <p>{TIPOS[org.tipo]}</p>
        </div>
      </div>
      {org.descricao && <p className="descricao">{org.descricao}</p>}
      {org.dono && <p className="campo-dica">Conta: {org.dono.nome} ({org.dono.email})</p>}
      <div className="acoes">
        {org.estadoValidacao !== 'rejeitada' && (
          <button type="button" className="botao" disabled={aEnviar} onClick={() => decidir('rejeitada')}>Rejeitar</button>
        )}
        {org.estadoValidacao !== 'validada' && (
          <button type="button" className="botao botao--principal" disabled={aEnviar} onClick={() => decidir('validada')}>Validar</button>
        )}
      </div>
    </article>
  );
}

// O separador "Validar" do administrador. Começa nas pendentes; as outras listas
// servem para corrigir uma decisão.
export default function ValidatePage() {
  const [estado, setEstado] = useState('pendente');
  const { dados: organizacoes, erro, recarregar, setDados } = useLoad(`/organizations?estado=${estado}`);

  return (
    <>
      <PageHeader titulo="Validar organizações" subtitulo="Só as validadas podem publicar eventos" />
      <div className="faixa" role="group" aria-label="Escolher o estado">
        {Object.entries(ESTADOS).map(([valor, texto]) => (
          <button key={valor} type="button" className="filtro" aria-pressed={valor === estado} onClick={() => setEstado(valor)}>
            {texto}
          </button>
        ))}
      </div>
      {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
      {!organizacoes && !erro && <Loading />}
      {organizacoes && (
        <div className="pagina">
          {organizacoes.map((org) => (
            // Depois da decisão, a organização sai desta lista.
            <Request key={org._id} org={org} onDecide={() => setDados((atuais) => atuais.filter((o) => o._id !== org._id))} />
          ))}
          {organizacoes.length === 0 && (
            <Empty titulo={estado === 'pendente' ? 'Está tudo tratado' : 'Nenhuma organização'}>
              {estado === 'pendente' && <p>Os novos pedidos de validação aparecem aqui.</p>}
            </Empty>
          )}
        </div>
      )}
    </>
  );
}
