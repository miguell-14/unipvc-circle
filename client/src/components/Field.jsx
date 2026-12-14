import { useId } from 'react';

// Um campo de formulário com rótulo, dica e mensagem de erro.
//   <Field rotulo="Email" name="email" type="email" erro={erro?.detalhes.email} />
//   <Field rotulo="Descrição" name="descricao" as="textarea" rows={4} />
export default function Field({ rotulo, dica, erro, as: Elemento = 'input', children, ...resto }) {
  const id = useId();
  const ajuda = erro || dica;
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <Elemento id={id} aria-invalid={Boolean(erro)} aria-describedby={ajuda ? `${id}-ajuda` : undefined} {...resto}>
        {children}
      </Elemento>
      {ajuda && <p id={`${id}-ajuda`} className={erro ? 'campo-erro' : 'campo-dica'}>{ajuda}</p>}
    </div>
  );
}

// Erro geral de um formulário. Quando há erros por campo, cada um já aparece no
// seu sítio e aqui basta dizer que há alguma coisa a corrigir.
export function FormError({ erro }) {
  if (!erro) return null;
  const temCampos = Object.keys(erro.detalhes || {}).length > 0;
  return <p className="aviso aviso--erro" role="alert">{temCampos ? 'Confirma os campos assinalados.' : erro.message}</p>;
}
