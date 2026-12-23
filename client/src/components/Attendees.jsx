import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import UserAvatar from './UserAvatar.jsx';
import { ErrorMessage } from './States.jsx';

const TITULOS = { vou: 'Vão', interesse: 'Com interesse' };

// Os números "X vão" e "Y com interesse" da página do evento. Com sessão são
// botões que abrem a lista das pessoas; sem sessão ficam só os números.
export default function Attendees({ evento }) {
  const { user } = useSession();
  const dialogo = useRef(null);
  const [tipo, setTipo] = useState('vou');
  // Só pede a lista depois de a janela abrir pela primeira vez (caminho null
  // até lá): a maior parte das pessoas não a abre.
  const [pedida, setPedida] = useState(false);
  const lista = useLoad(pedida ? `/events/${evento._id}/attendees` : null);
  const { vou, interesse } = evento.contagens;

  function abrir(qual) {
    setTipo(qual);
    // A partir da segunda vez, pede outra vez: entretanto alguém pode ter marcado.
    if (pedida) lista.recarregar();
    setPedida(true);
    dialogo.current.showModal();
  }

  const textos = {
    vou: <><strong>{vou}</strong> {vou === 1 ? 'vai' : 'vão'}</>,
    interesse: <><strong>{interesse}</strong> com interesse</>,
  };
  if (!user) return <>{['vou', 'interesse'].map((t) => <span key={t}>{textos[t]}</span>)}</>;

  const pessoas = lista.dados?.[tipo];
  return (
    <>
      {['vou', 'interesse'].map((t) => (
        <button key={t} type="button" onClick={() => abrir(t)}>{textos[t]}</button>
      ))}
      {/* createPortal: a janela fica no fim do <body> e não dentro do <p> dos
          números (uma <dialog> dentro de um <p> não é HTML válido, e herdava o
          estilo dos botões sublinhados). Continua a ser parte deste componente. */}
      {createPortal(<dialog ref={dialogo} className="dialogo dialogo--lista" aria-labelledby="quem-titulo">
        <h2 id="quem-titulo">Quem marcou</h2>
        <div className="faixa" role="group" aria-label="Escolher a lista">
          {['vou', 'interesse'].map((t) => (
            <button key={t} type="button" className="filtro" aria-pressed={t === tipo} onClick={() => setTipo(t)}>
              {TITULOS[t]} ({lista.dados ? lista.dados[t].length : evento.contagens[t]})
            </button>
          ))}
        </div>
        {lista.erro && <ErrorMessage erro={lista.erro} onRetry={lista.recarregar} />}
        {/* Os "esqueletos" do <Loading /> são da altura de um cartão: aqui basta o texto. */}
        {!lista.dados && !lista.erro && <p className="campo-dica" role="status">A carregar…</p>}
        {pessoas && (
          <ul className="pessoas">
            {pessoas.map((pessoa) => (
              <li key={pessoa._id}>
                <UserAvatar user={pessoa} />
                {pessoa.nome}
                {pessoa._id === user._id && <span className="campo-dica">(tu)</span>}
              </li>
            ))}
            {pessoas.length === 0 && (
              <li className="campo-dica">{tipo === 'vou' ? 'Ainda ninguém disse que vai.' : 'Ainda ninguém marcou interesse.'}</li>
            )}
          </ul>
        )}
        <button type="button" className="botao" onClick={() => dialogo.current.close()}>Fechar</button>
      </dialog>, document.body)}
    </>
  );
}
