import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field, { Choice, FormError, PasswordField } from '../components/Field.jsx';
import ResendButton from '../components/ResendButton.jsx';

const PAPEIS = { estudante: 'Sou estudante', organizacao: 'Sou uma organização' };

// O registo não inicia a sessão: a API envia um email com um link e a conta só
// fica ativa quando a pessoa o abre (ver ConfirmPage). Assim ninguém cria uma
// conta com um email que não existe ou que não é seu.
export default function RegisterPage() {
  const { user } = useSession();
  const { state } = useLocation();
  const [papel, setPapel] = useState('estudante');
  // O email para onde foi o link. Enquanto for null, mostra-se o formulário.
  const [enviado, setEnviado] = useState(null);
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    const resposta = await api('/auth/register', { metodo: 'POST', corpo: dados });
    setEnviado(resposta.email);
  });

  if (user) return <Navigate to={state?.de || '/'} replace />;

  if (enviado) {
    return (
      <AuthLayout titulo="Confirma o teu email">
        <p>Enviámos um link para <strong>{enviado}</strong>. Abre-o para ativar a conta. É válido durante 24 horas.</p>
        <p>Se não o vires na caixa de entrada, procura no spam.</p>
        <p>Não chegou? <ResendButton caminho="/auth/confirm/resend" email={enviado}>Enviar outra vez</ResendButton></p>
        <p>Enganaste-te no email? <button type="button" className="ligacao" onClick={() => setEnviado(null)}>Criar a conta outra vez</button></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout titulo="Criar conta">
      {/* noValidate: as mensagens vêm todas da API, em português e de uma vez. */}
      <form onSubmit={enviar} noValidate>
        <FormError erro={erro} />
        <Choice legenda="Tipo de conta" name="papel" opcoes={PAPEIS} inicial="estudante" onChange={setPapel} />
        <Field rotulo="O teu nome" name="nome" autoComplete="name" erro={erro?.detalhes?.nome}
          dica={papel === 'organizacao' ? 'O nome da organização escreves depois de entrar.' : undefined} />
        <Field rotulo="Email" name="email" type="email" autoComplete="username" erro={erro?.detalhes?.email}
          dica="O teu email do IPVC, por exemplo nome@ipvc.pt ou nome@estg.ipvc.pt. Vais receber um link para o confirmar." />
        <PasswordField rotulo="Palavra-passe" name="password" autoComplete="new-password"
          dica="Pelo menos 8 caracteres." erro={erro?.detalhes?.password} />
        <button type="submit" className="botao botao--principal" disabled={aEnviar}>
          {aEnviar ? 'A criar…' : 'Criar conta'}
        </button>
      </form>
      <p>Já tens conta? <Link to="/entrar" state={state}>Entrar</Link></p>
    </AuthLayout>
  );
}
