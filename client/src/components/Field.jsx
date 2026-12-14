import { useEffect, useId, useState } from 'react';

// Um campo de formulário com rótulo, dica e mensagem de erro.
//   <Field rotulo="Email" name="email" type="email" erro={erro?.detalhes.email} />
//   <Field rotulo="Descrição" name="descricao" as="textarea" rows={4} />
export default function Field({ rotulo, dica, erro, as: Elemento = 'input', children, ...resto }) {
  const id = useId();

  // O erro é do último envio: assim que a pessoa mexe no campo, deixa de se
  // mostrar. Cada envio começa por limpar os erros (ver useForm), por isso, se
  // a resposta trouxer a mesma mensagem, ela volta a aparecer.
  // Só conta mexer com um erro à vista (Boolean(erro), em baixo). Se contasse
  // sempre, o erro seguinte aparecia um instante tarde e o cursor não ia lá ter.
  const [mexido, setMexido] = useState(false);
  useEffect(() => setMexido(false), [erro]);
  const erroAtual = mexido ? undefined : erro;
  const ajuda = erroAtual || dica;
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <Elemento id={id} aria-invalid={Boolean(erroAtual)} aria-describedby={ajuda ? `${id}-ajuda` : undefined}
        onInput={() => setMexido(Boolean(erro))} {...resto}>
        {children}
      </Elemento>
      {ajuda && <p id={`${id}-ajuda`} className={erroAtual ? 'campo-erro' : 'campo-dica'}>{ajuda}</p>}
    </div>
  );
}

// Escolha entre poucas opções, todas à vista.
//   <Choice legenda="Tipo" name="tipo" opcoes={{ nucleo: 'Núcleo' }} inicial="nucleo" />
export function Choice({ legenda, name, opcoes, inicial, onChange }) {
  return (
    <fieldset className="escolha">
      <legend>{legenda}</legend>
      {Object.entries(opcoes).map(([valor, texto]) => (
        <label key={valor}>
          <input type="radio" name={name} value={valor} defaultChecked={valor === inicial} onChange={() => onChange?.(valor)} />
          <span>{texto}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Erro geral de um formulário. Quando há erros por campo, cada um já aparece no
// seu sítio e aqui basta dizer que há alguma coisa a corrigir.
export function FormError({ erro }) {
  if (!erro) return null;
  const temCampos = Object.keys(erro.detalhes || {}).length > 0;
  if (temCampos) return <p className="aviso aviso--erro aviso--campos" role="alert">Confirma os campos assinalados.</p>;
  return <p className="aviso aviso--erro" role="alert">{erro.message}</p>;
}
