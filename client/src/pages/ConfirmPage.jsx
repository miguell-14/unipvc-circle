import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { Loading } from '../components/States.jsx';

// A página do link de confirmação do email (/confirmar?token=...). Confirma
// logo ao abrir e, se correr bem, entra na conta e vai para o início.
export default function ConfirmPage() {
  const { iniciar } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const mostrar = useToast();
  // null: a confirmar. Depois: 'ja' (o link já tinha sido aberto) ou um erro.
  const [resultado, setResultado] = useState(null);
  // Em desenvolvimento, o StrictMode do React corre cada efeito duas vezes.
  // A segunda confirmação já recebia "jaConfirmado", sem sessão; com esta
  // marca, o pedido faz-se uma só vez.
  const pedido = useRef(false);

  useEffect(() => {
    if (pedido.current) return;
    pedido.current = true;
    api('/auth/confirm', { metodo: 'POST', corpo: { token: params.get('token') } }).then(
      (resposta) => {
        if (resposta.jaConfirmado) return setResultado('ja');
        iniciar(resposta);
        mostrar('Email confirmado. Bem-vindo ao UNIPVC Circle!');
        return navigate('/', { replace: true });
      },
      (erro) => setResultado(erro)
    );
  }, [params, iniciar, mostrar, navigate]);

  if (resultado === null) return <AuthLayout titulo="A confirmar o teu email"><Loading /></AuthLayout>;

  if (resultado === 'ja') {
    return (
      <AuthLayout titulo="Email confirmado">
        <p>O teu email já está confirmado. Já podes entrar.</p>
        <Link to="/entrar" className="botao botao--principal">Entrar</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout titulo="Não foi possível confirmar">
      <p className="aviso aviso--erro" role="alert">{resultado.message}</p>
      <p>Para receberes um link novo, tenta entrar com o teu email e a tua palavra-passe.</p>
      <Link to="/entrar" className="botao botao--principal">Entrar</Link>
    </AuthLayout>
  );
}
