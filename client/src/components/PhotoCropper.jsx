import { useEffect, useRef, useState } from 'react';

// Janela para enquadrar uma fotografia antes de a enviar. A moldura tem o
// formato com que a imagem vai aparecer (16:9 nos eventos, círculo nos
// logótipos): arrasta-se a imagem para a posição certa e aproxima-se com a
// barra de zoom.
//
// Como funciona: o estado guarda só o zoom e o ponto da imagem original que
// fica no centro da moldura (cx, cy, em píxeis da imagem). Daí calcula-se a
// parte visível ("janela", vw x vh) e, com percentagens, a posição do <img>
// dentro da moldura. Ao confirmar, essa mesma janela é recortada num canvas.
//
//   <PhotoCropper imagem={img} proporcao={16 / 9} maximo={1200} onConfirmar={fn} onCancelar={fn} />
// "imagem" é um HTMLImageElement já carregado (com decode()).
// "onConfirmar" recebe um canvas com o recorte, com o lado maior em "maximo" px.
export default function PhotoCropper({ imagem, proporcao, redonda = false, maximo, onConfirmar, onCancelar }) {
  const dialogo = useRef(null);
  const moldura = useRef(null);
  const arrasto = useRef(null);
  const w = imagem.naturalWidth;
  const h = imagem.naturalHeight;

  // Com zoom 1, a moldura fica cheia com a maior parte possível da imagem
  // (como o object-fit: cover).
  const larguraBase = Math.min(w, h * proporcao);
  const [zoom, setZoom] = useState(1);
  const [centro, setCentro] = useState({ cx: w / 2, cy: h / 2 });

  const vw = larguraBase / zoom;
  const vh = vw / proporcao;

  // O centro nunca deixa a moldura ver para fora da imagem.
  function limitar({ cx, cy }, largura = vw, altura = vh) {
    return {
      cx: Math.min(Math.max(cx, largura / 2), w - largura / 2),
      cy: Math.min(Math.max(cy, altura / 2), h - altura / 2),
    };
  }

  // showModal(): o <dialog> do browser prende o foco e fecha com Esc.
  useEffect(() => {
    dialogo.current.showModal();
  }, []);

  function mudarZoom(valor) {
    const novo = Number(valor);
    const largura = larguraBase / novo;
    setZoom(novo);
    setCentro((c) => limitar(c, largura, largura / proporcao));
  }

  // Arrastar com o dedo ou com o rato. setPointerCapture: o movimento continua
  // a contar mesmo que o dedo saia da moldura.
  function comecar(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { x: e.clientX, y: e.clientY, centro };
  }
  function mover(e) {
    if (!arrasto.current) return;
    // Converte os píxeis do ecrã em píxeis da imagem original.
    const porPixel = vw / moldura.current.getBoundingClientRect().width;
    const { x, y, centro: inicio } = arrasto.current;
    // Arrastar para a direita mostra o que está à esquerda: o centro recua.
    setCentro(limitar({ cx: inicio.cx - (e.clientX - x) * porPixel, cy: inicio.cy - (e.clientY - y) * porPixel }));
  }
  function largar() {
    arrasto.current = null;
  }

  // Com o teclado: as setas movem a imagem.
  function teclas(e) {
    const passo = vw * 0.05;
    const desvio = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (!desvio) return;
    e.preventDefault();
    setCentro((c) => limitar({ cx: c.cx + desvio[0], cy: c.cy + desvio[1] }));
  }

  function confirmar() {
    // Nunca aumenta: se a parte escolhida tiver menos de "maximo" px, fica assim.
    const largura = Math.round(Math.min(vw, maximo * Math.min(1, proporcao)));
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = Math.round(largura / proporcao);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // as partes transparentes de um PNG ficam brancas
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imagem, centro.cx - vw / 2, centro.cy - vh / 2, vw, vh, 0, 0, canvas.width, canvas.height);
    onConfirmar(canvas);
  }

  // Posição e tamanho do <img> em percentagem da moldura.
  const estilo = {
    width: `${(w / vw) * 100}%`,
    height: `${(h / vh) * 100}%`,
    left: `${(-(centro.cx - vw / 2) / vw) * 100}%`,
    top: `${(-(centro.cy - vh / 2) / vh) * 100}%`,
  };

  return (
    // onCancel: o Esc também conta como cancelar.
    <dialog ref={dialogo} className="dialogo" aria-labelledby="enquadrar-titulo"
      onCancel={(e) => { e.preventDefault(); onCancelar(); }}>
      <h2 id="enquadrar-titulo">Enquadrar a imagem</h2>
      <p className="campo-dica">Arrasta a imagem e usa o zoom. Fica como aparece dentro da moldura.</p>
      <div ref={moldura} className={`moldura ${redonda ? 'moldura--redonda' : ''}`} style={{ aspectRatio: proporcao }}
        tabIndex={0} role="img" aria-label="Pré-visualização do enquadramento. Usa as setas para mover a imagem."
        onPointerDown={comecar} onPointerMove={mover} onPointerUp={largar} onPointerCancel={largar} onKeyDown={teclas}>
        <img src={imagem.src} alt="" draggable={false} style={estilo} />
      </div>
      <label className="zoom">
        Zoom
        <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={(e) => mudarZoom(e.target.value)} />
      </label>
      <div className="acoes">
        <button type="button" className="botao" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="botao botao--principal" onClick={confirmar}>Usar esta imagem</button>
      </div>
    </dialog>
  );
}
