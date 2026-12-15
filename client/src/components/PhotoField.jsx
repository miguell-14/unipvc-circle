import { useEffect, useId, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { api } from '../api.js';

const LIMITE = 1024 * 1024; // 1 MB, o máximo que a API aceita

// Reduz a imagem no próprio telemóvel antes de a enviar. Uma fotografia de
// 4000 px e 5 MB fica com o lado maior em "maximo" px e, quase sempre, com
// menos de 300 KB: o envio é rápido mesmo com dados móveis.
// Passa sempre a JPEG, o formato mais leve para fotografias. As partes
// transparentes de um PNG ficam brancas.
async function reduce(ficheiro, maximo) {
  // O browser abre a imagem como abriria num <img>. Também a roda como foi
  // tirada: o telemóvel guarda a rotação à parte, nos dados EXIF.
  const imagem = new Image();
  imagem.src = URL.createObjectURL(ficheiro);
  try {
    await imagem.decode();
  } catch {
    throw new Error('Não foi possível abrir esse ficheiro. Escolhe uma fotografia em JPG ou PNG.');
  } finally {
    URL.revokeObjectURL(imagem.src);
  }

  // Desenha-a num canvas com o tamanho novo (nunca maior do que a original).
  const escala = Math.min(1, maximo / Math.max(imagem.naturalWidth, imagem.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(imagem.naturalWidth * escala);
  canvas.height = Math.round(imagem.naturalHeight * escala);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);

  // Uma imagem com muito pormenor pode ainda passar de 1 MB: tenta-se com
  // menos qualidade.
  for (const qualidade of [0.8, 0.6, 0.4]) {
    const jpeg = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', qualidade); });
    if (jpeg && jpeg.size <= LIMITE) return jpeg;
  }
  throw new Error('Não foi possível reduzir esta imagem. Experimenta outra.');
}

// Campo para escolher uma imagem do telemóvel ou do computador. A imagem é
// enviada logo que se escolhe; o formulário recebe só o caminho que a API
// devolve, num campo escondido com o "name" indicado.
//   <PhotoField name="imagem" inicial={evento?.imagem} maximo={1200} onEnviando={setAEnviarFoto} />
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

  async function escolher(e) {
    const ficheiro = e.target.files[0];
    e.target.value = ''; // para se poder escolher outra vez o mesmo ficheiro
    if (!ficheiro) return;
    setMexido(true);
    setProblema(null);
    setAEnviar(true);
    onEnviando?.(true);
    try {
      const { url: nova } = await api('/images', { metodo: 'POST', corpo: await reduce(ficheiro, maximo) });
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
    </div>
  );
}
