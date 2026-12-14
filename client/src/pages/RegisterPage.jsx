import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '../api.js';
import { useForm } from '../hooks.js';
import { useSession } from '../session.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field, { FormError } from '../components/Field.jsx';

const PAPEIS = [
  { valor: 'estudante', texto: 'Sou estudante' },
  { valor: 'organizacao', texto: 'Sou uma organização' },
];

export default function RegisterPage() {
  const { user, iniciar } = useSession();
  const { state } = useLocation();
  const [papel, setPapel] = useState('estudante');
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    iniciar(await api('/auth/register', { metodo: 'POST', corpo: dados }));
  });

  if (user) return <Navigate to={state?.de || '/'} replace />;

  return (
    <AuthLayout titulo="Criar conta">
      {/* noValidate: as mensagens vêm todas da API, em português e de uma vez. */}
      <form onSubmit={enviar} noValidate>
        <FormError erro={erro} />
        <fieldset className="escolha">
          <legend>Tipo de conta</legend>
          {PAPEIS.map(({ valor, texto }) => (
            <label key={valor}>
              <input type="radio" name="papel" value={valor} checked={papel === valor} onChange={() => setPapel(valor)} />
              <span>{texto}</span>
            </label>
          ))}
        </fieldset>
        <Field rotulo="O teu nome" name="nome" autoComplete="name" erro={erro?.detalhes?.nome}
          dica={papel === 'organizacao' ? 'O nome da organização escreves no passo seguinte.' : undefined} />
        <Field rotulo="Email" name="email" type="email" autoComplete="username" erro={erro?.detalhes?.email} />
        <Field rotulo="Palavra-passe" name="password" type="password" autoComplete="new-password"
          dica="Pelo menos 8 caracteres." erro={erro?.detalhes?.password} />
        <button type="submit" className="botao botao--principal" disabled={aEnviar}>
          {aEnviar ? 'A criar…' : 'Criar conta'}
        </button>
      </form>
      <p>Já tens conta? <Link to="/entrar" state={state}>Entrar</Link></p>
    </AuthLayout>
  );
}
