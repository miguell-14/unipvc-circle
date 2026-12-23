import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from './api.js';

// Última resposta de cada caminho. Ao voltar atrás, o ecrã aparece logo com o
// que já tínhamos (e na mesma posição) e atualiza-se quando chega a resposta.
const cache = new Map();
export const clearCache = () => cache.clear();

// Vai buscar dados quando o ecrã abre e sempre que o caminho muda.
//   const { dados, erro, recarregar, setDados } = useLoad('/events');
// Enquanto "dados" e "erro" estiverem vazios, está a carregar. Com caminho
// null não pede nada (por exemplo, os dados só de quem tem sessão).
export function useLoad(caminho) {
  const [resposta, setResposta] = useState({});
  const [pedido, setPedido] = useState(0);

  function guardar(dados) {
    cache.set(caminho, dados);
    setResposta({ caminho, dados });
  }

  useEffect(() => {
    if (!caminho) return undefined;
    // Se o caminho mudar antes de a resposta chegar, ela já não interessa. Sem
    // isto, ao trocar depressa de filtro podia aparecer o resultado do anterior.
    let atual = true;
    api(caminho).then(
      (dados) => { if (atual) guardar(dados); },
      // Com dados em cache, é melhor mostrá-los do que trocá-los por um erro.
      (erro) => { if (atual && !cache.get(caminho)) setResposta({ caminho, erro }); }
    );
    return () => { atual = false; };
  }, [caminho, pedido]);

  const { dados, erro } = resposta.caminho === caminho ? resposta : { dados: cache.get(caminho) };

  return {
    dados,
    erro,
    recarregar: () => {
      setResposta({});
      setPedido((n) => n + 1);
    },
    // Altera os dados sem novo pedido: setDados((atuais) => novos)
    setDados: (muda) => guardar(muda(cache.get(caminho))),
  };
}

// A hora atual, atualizada de vez em quando. Serve para o que depende do
// relógio: um evento sai de "A decorrer agora" quando termina.
export function useNow(intervalo = 30000) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), intervalo);
    return () => clearInterval(id);
  }, [intervalo]);
  return agora;
}

// Devolve uma função que volta ao ecrã anterior. Quem abriu este por um link
// (key 'default') não tem para onde voltar dentro da app: vai para o início.
export function useGoBack() {
  const navigate = useNavigate();
  const { key } = useLocation();
  return () => (key === 'default' ? navigate('/') : navigate(-1));
}

// Estado de um formulário: a enviar, erro geral e erro de cada campo.
//   const { enviar, aEnviar, erro } = useForm(async (dados) => { ... });
//   <form onSubmit={enviar}>
export function useForm(fn) {
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState(null);
  const form = useRef(null);

  // Depois de um erro, leva a pessoa ao primeiro campo assinalado: num
  // formulário comprido, ele pode estar fora do ecrã.
  useEffect(() => {
    if (erro) form.current.querySelector('[aria-invalid="true"]')?.focus();
  }, [erro]);

  async function enviar(e) {
    e.preventDefault();
    form.current = e.currentTarget;
    const dados = Object.fromEntries(new FormData(e.currentTarget));
    setAEnviar(true); // desativa o botão: dois toques não criam dois eventos
    setErro(null);
    try {
      await fn(dados, form.current); // o formulário, para quem o quiser limpar (form.reset())
    } catch (err) {
      setErro(err);
    } finally {
      setAEnviar(false);
    }
  }
  return { enviar, aEnviar, erro };
}
