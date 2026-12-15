import { useState } from 'react';
import { api } from '../api.js';
import { TIPOS } from '../format.js';
import { useForm } from '../hooks.js';
import Field, { Choice, FormError } from './Field.jsx';
import PhotoField from './PhotoField.jsx';

// Serve para criar a organização (sem "organizacao") e para editar os dados.
export default function OrganizationForm({ organizacao, onSave }) {
  const [aEnviarFoto, setAEnviarFoto] = useState(false);
  const { enviar, aEnviar, erro } = useForm(async (dados) => {
    onSave(organizacao
      ? await api(`/organizations/${organizacao._id}`, { metodo: 'PATCH', corpo: dados })
      : await api('/organizations', { metodo: 'POST', corpo: dados }));
  });

  return (
    <form className="cartao seccao" onSubmit={enviar} noValidate>
      <Field rotulo="Nome" name="nome" defaultValue={organizacao?.nome} erro={erro?.detalhes?.nome} />
      {/* O tipo só se escolhe ao criar: a API não o deixa mudar depois. */}
      {!organizacao && <Choice legenda="Tipo" name="tipo" opcoes={TIPOS} inicial="nucleo" />}
      <Field rotulo="Descrição" name="descricao" as="textarea" rows={4} defaultValue={organizacao?.descricao}
        dica="O que fazem e para quem. Aparece na página da organização." erro={erro?.detalhes?.descricao} />
      <PhotoField rotulo="Logótipo (opcional)" name="logotipo" inicial={organizacao?.logotipo} maximo={400} redonda
        dica="Aparece num círculo: uma imagem quadrada fica melhor." erro={erro?.detalhes?.logotipo} onEnviando={setAEnviarFoto} />
      <FormError erro={erro} />
      <button type="submit" className="botao botao--principal" disabled={aEnviar || aEnviarFoto}>
        {organizacao ? 'Guardar' : 'Criar e pedir validação'}
      </button>
    </form>
  );
}
