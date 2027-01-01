import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field, { FormError, PasswordField } from '../components/Field.jsx';
import ResendButton from '../components/ResendButton.jsx';

export default function LoginPage() {
  const { user, iniciar } = useSession();
  const { state } = useLocation();
  // O email da última tentativa, para o botão "Enviar o link outra vez".
  const [email, setEmail] = useState('');
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    setEmail(dados.email);
    iniciar(await api('/auth/login', { metodo: 'POST', corpo: { email: dados.email, password: dados.password } }));
  });

  // Depois de entrar, volta ao ecrã onde estava ou vai para o início.
  if (user) return <Navigate to={state?.de || '/'} replace />;

  return (
    <AuthLayout titulo="Entrar">
      <form onSubmit={enviar}>
        <FormError erro={erro} />
        {/* A API responde 403 com este código quando a palavra-passe está
            certa mas a conta ainda não foi confirmada. */}
        {erro?.codigo === 'email_por_confirmar' && (
          <p>Não chegou? <ResendButton caminho="/auth/confirm/resend" email={email}>Enviar o link outra vez</ResendButton></p>
        )}
        <Field rotulo="Email" name="email" type="email" autoComplete="username" required />
        <PasswordField rotulo="Palavra-passe" name="password" autoComplete="current-password" required />
        <Link to="/recuperar" state={state} className="esqueci">Esqueceste-te da palavra-passe?</Link>
        <button type="submit" className="botao botao--principal" disabled={aEnviar}>
          {aEnviar ? 'A entrar…' : 'Entrar'}
        </button>
      </form>
      <p>Ainda não tens conta? <Link to="/registar" state={state}>Criar conta</Link></p>
      <p><Link to="/agenda">Ver a agenda sem conta</Link></p>
    </AuthLayout>
  );
}
