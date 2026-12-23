import { useState } from 'react';
import { api } from '../api.js';
import { useForm, useGoBack } from '../hooks.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';
import Field, { FormError } from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import PhotoField from '../components/PhotoField.jsx';

// Nome e fotografia. A resposta da API é o utilizador atualizado: passa para
// a sessão, e o Perfil, o separador e os comentários novos mudam logo.
function ProfileForm() {
  const { user, atualizar } = useSession();
  const voltar = useGoBack();
  const mostrar = useToast();
  const [aEnviarFoto, setAEnviarFoto] = useState(false);
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    atualizar(await api('/users/me', { metodo: 'PATCH', corpo: dados }));
    mostrar('Perfil guardado.');
    voltar();
  });

  return (
    <form className="cartao seccao" onSubmit={enviar} noValidate>
      <PhotoField rotulo="Fotografia (opcional)" name="foto" inicial={user.foto} maximo={400} redonda
        dica="Aparece no teu perfil e nos teus comentários." erro={erro?.detalhes?.foto} onEnviando={setAEnviarFoto} />
      <Field rotulo="Nome" name="nome" defaultValue={user.nome} autoComplete="name" erro={erro?.detalhes?.nome} />
      <FormError erro={erro} />
      <button type="submit" className="botao botao--principal" disabled={aEnviar || aEnviarFoto}>Guardar</button>
    </form>
  );
}

// A palavra-passe tem um formulário à parte: a API pede a atual e responde
// 204, sem dados. A sessão continua aberta.
function PasswordForm() {
  const mostrar = useToast();
  const { enviar, aEnviar, erro } = useForm(async (dados, form) => {
    await api('/users/me/password', { metodo: 'PATCH', corpo: dados });
    form.reset(); // não deixa as palavras-passe escritas no ecrã
    mostrar('Palavra-passe alterada.');
  });

  return (
    <form className="cartao seccao" onSubmit={enviar} noValidate>
      <h2>Mudar a palavra-passe</h2>
      {/* autoComplete: o gestor de palavras-passe do telemóvel percebe qual é
          a atual e oferece-se para guardar a nova. */}
      <Field rotulo="Palavra-passe atual" name="atual" type="password" autoComplete="current-password"
        erro={erro?.detalhes?.atual} />
      <Field rotulo="Palavra-passe nova" name="nova" type="password" autoComplete="new-password"
        dica="Pelo menos 8 caracteres." erro={erro?.detalhes?.nova} />
      <FormError erro={erro} />
      <button type="submit" className="botao" disabled={aEnviar}>Mudar a palavra-passe</button>
    </form>
  );
}

// Numa conta de organização, a imagem e o nome que se veem são os da
// organização (editam-se em "Editar dados da organização"): aqui fica só a
// palavra-passe.
export default function EditProfilePage() {
  const { user } = useSession();
  const organizacao = user.papel === 'organizacao';
  return (
    <>
      <PageHeader titulo={organizacao ? 'A tua conta' : 'Editar perfil'} subtitulo={user.email} voltar />
      <div className="pagina">
        {!organizacao && <ProfileForm />}
        <PasswordForm />
        <p className="campo-dica">O email não se pode mudar.</p>
      </div>
    </>
  );
}
