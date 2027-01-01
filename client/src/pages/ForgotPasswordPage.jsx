import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field, { FormError } from '../components/Field.jsx';
import ResendButton from '../components/ResendButton.jsx';

// Recuperar a palavra-passe: a pessoa escreve o email e a API envia um link
// para a página /repor (ResetPasswordPage). A API responde igual quer a conta
// exista quer não, por isso a mensagem diz "se houver uma conta", e não
// "enviámos".
export default function ForgotPasswordPage() {
  const { user } = useSession();
  const { state } = useLocation();
  // O email para onde foi o pedido. Enquanto for null, mostra-se o formulário.
  const [email, setEmail] = useState(null);

  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    await api('/auth/password/forgot', { metodo: 'POST', corpo: { email: dados.email } });
    setEmail(dados.email.trim());
  });

  if (user) return <Navigate to={state?.de || '/'} replace />;

  if (email !== null) {
    return (
      <AuthLayout titulo="Vê o teu email">
        <p>Se houver uma conta com <strong>{email}</strong>, enviámos um link para escolheres uma palavra-passe nova. É válido durante 1 hora.</p>
        <p>Se não o vires na caixa de entrada, procura no spam.</p>
        <p>Não chegou? <ResendButton caminho="/auth/password/forgot" email={email}>Enviar outra vez</ResendButton></p>
        <p><button type="button" className="ligacao" onClick={() => setEmail(null)}>Usar outro email</button></p>
        <p><Link to="/entrar" state={state}>Voltar a entrar</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout titulo="Recuperar a palavra-passe">
      <p>Escreve o email da tua conta. Enviamos-te um link para escolheres uma palavra-passe nova.</p>
      <form onSubmit={enviar} noValidate>
        <FormError erro={erro} />
        <Field rotulo="Email" name="email" type="email" autoComplete="username" erro={erro?.detalhes?.email} />
        <button type="submit" className="botao botao--principal" disabled={aEnviar}>
          {aEnviar ? 'A enviar…' : 'Enviar link'}
        </button>
      </form>
      <p><Link to="/entrar" state={state}>Voltar a entrar</Link></p>
    </AuthLayout>
  );
}
