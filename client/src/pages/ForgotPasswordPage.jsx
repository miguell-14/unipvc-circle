import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field, { FormError, PasswordField } from '../components/Field.jsx';

// Recuperar a palavra-passe, em dois passos no mesmo ecrã:
// 1. a pessoa escreve o email e a API envia um código de 6 dígitos;
// 2. escreve o código e a palavra-passe nova, e fica logo com a sessão iniciada.
// A API responde igual quer a conta exista quer não, por isso o passo 2 diz
// "se houver uma conta", e não "enviámos".
export default function ForgotPasswordPage() {
  const { user, iniciar } = useSession();
  const { state } = useLocation();
  const mostrar = useToast();
  // O email do passo 1. Enquanto for null, mostra-se o passo 1.
  const [email, setEmail] = useState(null);

  const pedir = useForm(async (dados) => {
    await api('/auth/password/forgot', { metodo: 'POST', corpo: { email: dados.email } });
    setEmail(dados.email.trim());
  });
  const repor = useForm(async ({ codigo, nova }) => {
    iniciar(await api('/auth/password/reset', { metodo: 'POST', corpo: { email, codigo, nova } }));
    mostrar('Palavra-passe mudada.');
  });

  async function reenviar() {
    try {
      await api('/auth/password/forgot', { metodo: 'POST', corpo: { email } });
      mostrar('Se houver uma conta, enviámos outro código. Pode demorar um minuto.');
    } catch (erro) {
      mostrar(erro.message);
    }
  }

  if (user) return <Navigate to={state?.de || '/'} replace />;

  if (email === null) {
    return (
      <AuthLayout titulo="Recuperar a palavra-passe">
        <p>Escreve o email da tua conta. Enviamos-te um código para escolheres uma palavra-passe nova.</p>
        {/* As "key" diferentes nos dois formulários obrigam o React a criar
            campos novos no passo 2. Sem elas, aproveitava o campo do email (está
            no mesmo sítio) e o "Código" aparecia já com o email escrito. */}
        <form key="email" onSubmit={pedir.enviar} noValidate>
          <FormError erro={pedir.erro} />
          <Field rotulo="Email" name="email" type="email" autoComplete="username" erro={pedir.erro?.detalhes?.email} />
          <button type="submit" className="botao botao--principal" disabled={pedir.aEnviar}>
            {pedir.aEnviar ? 'A enviar…' : 'Enviar código'}
          </button>
        </form>
        <p><Link to="/entrar" state={state}>Voltar a entrar</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout titulo="Escolher uma palavra-passe nova">
      <p>Se houver uma conta com <strong>{email}</strong>, enviámos um código de 6 dígitos. É válido durante 15 minutos. Se não o vires, procura no spam.</p>
      <form key="codigo" onSubmit={repor.enviar} noValidate>
        <FormError erro={repor.erro} />
        {/* one-time-code: o telemóvel sugere o código que chegou por email ou SMS. */}
        <Field rotulo="Código" name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
          erro={repor.erro?.detalhes?.codigo} />
        <PasswordField rotulo="Palavra-passe nova" name="nova" autoComplete="new-password"
          dica="Pelo menos 8 caracteres." erro={repor.erro?.detalhes?.nova} />
        <button type="submit" className="botao botao--principal" disabled={repor.aEnviar}>
          {repor.aEnviar ? 'A guardar…' : 'Guardar e entrar'}
        </button>
      </form>
      <p>Não chegou? <button type="button" className="ligacao" onClick={reenviar}>Enviar outro código</button></p>
      <p><button type="button" className="ligacao" onClick={() => setEmail(null)}>Usar outro email</button></p>
    </AuthLayout>
  );
}
