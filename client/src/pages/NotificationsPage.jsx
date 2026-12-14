import { Link } from 'react-router';
import { Bell, CalendarClock, CalendarPlus, CalendarX, Megaphone } from 'lucide-react';
import { formatAgo } from '../format.js';
import { useNow } from '../hooks.js';
import { linkTo, useNotifications } from '../notifications.jsx';
import LoadMoreButton from '../components/LoadMoreButton.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

const ICONES = {
  evento_novo: CalendarPlus,
  evento_alterado: CalendarClock,
  evento_cancelado: CalendarX,
  aviso: Megaphone,
};

// Uma notificação. Tocar nela abre o evento ou o aviso e marca-a como lida.
function NotificationItem({ notificacao, agora, onOpen }) {
  const { tipo, texto, lida, createdAt } = notificacao;
  const Icone = ICONES[tipo] || Bell;
  return (
    <li>
      <Link to={linkTo(notificacao)} onClick={onOpen} className={`notificacao ${lida ? '' : 'notificacao--por-ler'}`}>
        <span className={`avatar avatar--${tipo}`}><Icone aria-hidden="true" /></span>
        <div>
          {!lida && <span className="so-leitor">Por ler: </span>}
          <p>{texto}</p>
          <time dateTime={createdAt}>{formatAgo(createdAt, agora)}</time>
        </div>
      </Link>
    </li>
  );
}

// O separador "Avisos" do estudante: eventos novos, alterações, cancelamentos e
// os avisos que as organizações escrevem.
export default function NotificationsPage() {
  const { dados, erro, recarregar, setDados, marcarLida, marcarTodas } = useNotifications();
  const agora = useNow();

  let conteudo;
  if (erro) conteudo = <ErrorMessage erro={erro} onRetry={recarregar} />;
  else if (!dados) conteudo = <Loading />;
  else {
    const { notificacoes, temMais } = dados;
    conteudo = (
      <div className="pagina">
        {notificacoes.length > 0 && (
          <ul className="cartao">
            {notificacoes.map((n) => (
              <NotificationItem key={n._id} notificacao={n} agora={agora} onOpen={() => marcarLida(n)} />
            ))}
          </ul>
        )}
        {temMais && (
          <LoadMoreButton caminho={`/notifications?antes=${notificacoes.at(-1).createdAt}`} setDados={setDados} lista="notificacoes" />
        )}
        {notificacoes.length === 0 && (
          <Empty titulo="Ainda não tens avisos">
            <p>Segue uma organização ou marca um evento. As novidades, as mudanças de hora e os cancelamentos aparecem aqui.</p>
            <Link to="/organizacoes" className="botao botao--principal">Descobrir organizações</Link>
          </Empty>
        )}
      </div>
    );
  }

  const porLer = dados?.naoLidas > 0;
  return (
    <>
      <PageHeader titulo="Avisos" subtitulo={porLer ? `${dados.naoLidas} por ler` : 'Novidades, alterações e cancelamentos'}>
        {porLer && (
          <button type="button" className="botao botao--pequeno" onClick={marcarTodas} aria-label="Marcar todas como lidas">
            Marcar todas
          </button>
        )}
      </PageHeader>
      {conteudo}
    </>
  );
}
