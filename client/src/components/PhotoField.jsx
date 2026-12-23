import { useEffect, useId, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { api } from '../api.js';
import PhotoCropper from './PhotoCropper.jsx';

const LIMITE = 1024 * 1024; // 1 MB, o máximo que a API aceita

// Abre o ficheiro escolhido como abriria num <img>. O browser também o roda
// como foi tirado: o telemóvel guarda a rotação à parte, nos dados EXIF.
// O endereço temporário (blob:) fica vivo enquanto a janela de enquadramento
// o mostra; libertar() apaga-o no fim.
async function abrir(ficheiro) {
  const imagem = new Image();
  imagem.src = URL.createObjectURL(ficheiro);
  try {
    await imagem.decode();
    return imagem;
  } catch {
    libertar(imagem);
    throw new Error('Não foi possível abrir esse ficheiro. Escolhe uma fotografia em JPG ou PNG.');
  }
}

function libertar(imagem) {
  URL.revokeObjectURL(imagem.src);
}

// Passa o recorte a JPEG, o formato mais leve para fotografias. Uma imagem
// com muito pormenor pode ainda passar de 1 MB: tenta-se com menos qualidade.
async function paraJpeg(canvas) {
  for (const qualidade of [0.8, 0.6, 0.4]) {
    const jpeg = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', qualidade); });
    if (jpeg && jpeg.size <= LIMITE) return jpeg;
  }
  throw new Error('Não foi possível reduzir esta imagem. Experimenta outra.');
}

// Campo para escolher uma imagem do telemóvel ou do computador. Depois de a
// escolher, a pessoa enquadra-a (PhotoCropper) e a imagem é logo enviada; o formulário recebe só o caminho que a API
// devolve, num campo escondido com o "name" indicado.
//   <PhotoField name="imagem" inicial={evento?.imagem} maximo={1200} onEnviando={setAEnviarFoto} />
// "maximo" é o lado maior da imagem enviada, em px. Com "redonda", a moldura
// é um círculo (logótipos); sem ela, tem o formato 16:9 das capas.
// "onEnviando" avisa o formulário, que não deve ser enviado a meio.
export default function PhotoField({ name, inicial = '', maximo, rotulo, dica, erro, redonda = false, onEnviando }) {
  const id = useId();
  const seletor = useRef(null);
  const [url, setUrl] = useState(inicial);
  const [aEnviar, setAEnviar] = useState(false);
  const [problema, setProblema] = useState(null);

  // O erro da API é do último envio do formulário: deixa de se mostrar quando
  // a pessoa troca ou remove a imagem (como no Field).
  const [mexido, setMexido] = useState(false);
  useEffect(() => setMexido(false), [erro]);
  const mensagem = problema || (mexido ? null : erro);

  // A imagem aberta, à espera de ser enquadrada (a janela só aparece com ela).
  const [aEnquadrar, setAEnquadrar] = useState(null);

  async function escolher(e) {
    const ficheiro = e.target.files[0];
    e.target.value = ''; // para se poder escolher outra vez o mesmo ficheiro
    if (!ficheiro) return;
    setMexido(true);
    setProblema(null);
    try {
      setAEnquadrar(await abrir(ficheiro));
    } catch (err) {
      setProblema(err.message);
    }
  }

  function cancelar() {
    libertar(aEnquadrar);
    setAEnquadrar(null);
  }

  async function enviar(canvas) {
    libertar(aEnquadrar);
    setAEnquadrar(null);
    setAEnviar(true);
    onEnviando?.(true);
    try {
      const { url: nova } = await api('/images', { metodo: 'POST', corpo: await paraJpeg(canvas) });
      setUrl(nova);
    } catch (err) {
      setProblema(err.message);
    } finally {
      setAEnviar(false);
      onEnviando?.(false);
    }
  }

  function remover() {
    setUrl('');
    setMexido(true);
    setProblema(null);
  }

  return (
    <div className="campo foto" role={rotulo ? 'group' : undefined} aria-labelledby={rotulo ? `${id}-rotulo` : undefined}>
      {rotulo && <p id={`${id}-rotulo`} className="campo-rotulo">{rotulo}</p>}
      {/* key: com outra imagem, o erro de carregamento da anterior não conta. */}
      {url && <img key={url} className={`previa ${redonda ? 'previa--redonda' : ''}`} src={url} alt=""
        onError={(e) => { e.currentTarget.hidden = true; }} />}
      <div className="acoes">
        {/* O <input type="file"> verdadeiro está escondido: este botão abre-o.
            No telemóvel, o sistema deixa escolher da galeria ou tirar uma fotografia. */}
        <button type="button" className="botao" onClick={() => seletor.current.click()} disabled={aEnviar}
          aria-invalid={Boolean(mensagem)} aria-describedby={`${id}-ajuda`}>
          <ImagePlus aria-hidden="true" />
          {url ? 'Trocar imagem' : 'Escolher imagem'}
        </button>
        {url && <button type="button" className="botao" onClick={remover} disabled={aEnviar}>Remover</button>}
      </div>
      {/* role="status": os leitores de ecrã leem o que aqui aparece (a enviar, erros). */}
      <p id={`${id}-ajuda`} className={mensagem ? 'campo-erro' : 'campo-dica'} role="status">
        {aEnviar ? 'A enviar a imagem…' : mensagem || dica}
      </p>
      <input ref={seletor} type="file" accept="image/*" hidden onChange={escolher} />
      <input type="hidden" name={name} value={url} />
      {aEnquadrar && (
        <PhotoCropper imagem={aEnquadrar} proporcao={redonda ? 1 : 16 / 9} redonda={redonda} maximo={maximo}
          onConfirmar={enviar} onCancelar={cancelar} />
      )}
    </div>
  );
}
