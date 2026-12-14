import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../toast.jsx';

// Botão para pedir o resto de uma lista, quando a API diz que há mais.
// "caminho" é o pedido seguinte, "setDados" é o do useLoad e "lista" é o nome da
// lista na resposta. Com "noInicio", os que chegam ficam antes dos que já cá
// estão: é o caso dos comentários, em que se pedem os mais antigos.
export default function LoadMoreButton({
  caminho, setDados, lista = 'eventos', noInicio = false, children = 'Carregar mais',
}) {
  const mostrar = useToast();
  const [aCarregar, setACarregar] = useState(false);

  async function carregar() {
    setACarregar(true);
    try {
      const pagina = await api(caminho);
      setDados((atual) => {
        // Se entretanto foi publicado um evento, a página seguinte pode trazer
        // outra vez algum que já cá está.
        const ids = new Set(atual[lista].map((x) => x._id));
        const novos = pagina[lista].filter((x) => !ids.has(x._id));
        return {
          ...atual,
          [lista]: noInicio ? [...novos, ...atual[lista]] : [...atual[lista], ...novos],
          temMais: pagina.temMais,
        };
      });
    } catch (e) {
      mostrar(e.message);
    } finally {
      setACarregar(false);
    }
  }

  return (
    <button type="button" className="botao" disabled={aCarregar} onClick={carregar}>
      {aCarregar ? 'A carregar…' : children}
    </button>
  );
}
