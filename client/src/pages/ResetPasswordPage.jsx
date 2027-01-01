import { Link, Navigate, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { FormError, PasswordField } from '../components/Field.jsx';

// A página do link "escolher uma palavra-passe nova" (/repor?token=...).
// O token vem no endereço; a API confirma-o só quando a pessoa guarda, e
// responde com a sessão iniciada, como o login.
export default function ResetPasswordPage() {
  const { user, iniciar } = useSession();
  const [params] = useSearchParams();
  const mostrar = useToast();
  const token = params.get('token');

  const { enviar, aEnviar, erro } = useForm(async ({ nova }) => {
    iniciar(await api('/auth/password/reset', { metodo: 'POST', corpo: { token, nova } }));
    mostrar('Palavra-passe mudada.');
  });

  // Quem já tem sessão não precisa disto.
  if (user) return <Navigate to="/" replace />;

  // Um 400 sem erro no campo "nova" é do link (inválido, expirado ou já
  // usado), e não da palavra-passe.
  const linkInvalido = !token || (erro?.status === 400 && !erro.detalhes?.nova);

  return (
    <AuthLayout titulo="Escolher uma palavra-passe nova">
      {linkInvalido ? (
        <>
          <p className="aviso aviso--erro" role="alert">{erro?.message || 'Este link não está completo.'}</p>
          <p><Link to="/recuperar">Pedir um link novo</Link></p>
        </>
      ) : (
        <form onSubmit={enviar} noValidate>
          <FormError erro={erro} />
          <PasswordField rotulo="Palavra-passe nova" name="nova" autoComplete="new-password"
            dica="Pelo menos 8 caracteres." erro={erro?.detalhes?.nova} />
          <button type="submit" className="botao botao--principal" disabled={aEnviar}>
            {aEnviar ? 'A guardar…' : 'Guardar e entrar'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
