import { useEffect, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Um campo de formulário com rótulo, dica e mensagem de erro.
//   <Field rotulo="Email" name="email" type="email" erro={erro?.detalhes.email} />
//   <Field rotulo="Descrição" name="descricao" as="textarea" rows={4} />
// "acao" é um botão que fica dentro do campo, à direita (ver PasswordField).
export default function Field({ rotulo, dica, erro, acao, as: Elemento = 'input', children, ...resto }) {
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
  const campo = (
    <Elemento id={id} aria-invalid={Boolean(erroAtual)} aria-describedby={ajuda ? `${id}-ajuda` : undefined}
      onInput={() => setMexido(Boolean(erro))} {...resto}>
      {children}
    </Elemento>
  );
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {acao ? <div className="campo-acao">{campo}{acao}</div> : campo}
      {ajuda && <p id={`${id}-ajuda`} className={erroAtual ? 'campo-erro' : 'campo-dica'}>{ajuda}</p>}
    </div>
  );
}

// Campo de palavra-passe com um botão (o olho) para ver o que se escreveu. No
// telemóvel é fácil trocar uma letra sem dar por isso (issue 3). Ao mostrar,
// o campo passa a "text"; é o mesmo <input>, por isso o que já lá está fica.
// autoCapitalize e spellCheck desligados: com o texto à vista, o iPhone punha a
// primeira letra em maiúscula e sublinhava a palavra-passe como erro.
//   <PasswordField rotulo="Palavra-passe" name="password" autoComplete="current-password" />
export function PasswordField(props) {
  const [visivel, setVisivel] = useState(false);
  const Icone = visivel ? EyeOff : Eye;
  const acao = (
    <button type="button" className="mostrar" aria-pressed={visivel}
      aria-label={visivel ? 'Esconder a palavra-passe' : 'Mostrar a palavra-passe'} onClick={() => setVisivel(!visivel)}>
      <Icone aria-hidden="true" />
    </button>
  );
  return <Field {...props} type={visivel ? 'text' : 'password'} autoCapitalize="off" spellCheck={false} acao={acao} />;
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
