import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../toast.jsx';

// Botão no fim de uma lista de eventos, para quando a API diz que há mais.
// "caminho" é o pedido da página seguinte e "setDados" é o do useLoad da lista.
export default function LoadMoreButton({ caminho, setDados }) {
  const mostrar = useToast();
  const [aCarregar, setACarregar] = useState(false);

  async function carregar() {
    setACarregar(true);
    try {
      const pagina = await api(caminho);
      setDados((atual) => {
        // Se entretanto foi publicado um evento, a página seguinte pode trazer
        // outra vez algum que já cá está.
        const ids = new Set(atual.eventos.map((e) => e._id));
        const novos = pagina.eventos.filter((e) => !ids.has(e._id));
        return { eventos: [...atual.eventos, ...novos], temMais: pagina.temMais };
      });
    } catch (e) {
      mostrar(e.message);
    } finally {
      setACarregar(false);
    }
  }

  return (
    <button type="button" className="botao" disabled={aCarregar} onClick={carregar}>
      {aCarregar ? 'A carregar…' : 'Carregar mais'}
    </button>
  );
}
