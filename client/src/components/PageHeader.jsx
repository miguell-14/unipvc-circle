import { ArrowLeft } from 'lucide-react';
import { useGoBack } from '../hooks.js';

export function BackButton() {
  const voltar = useGoBack();
  return (
    <button type="button" className="botao-redondo" onClick={voltar} aria-label="Voltar">
      <ArrowLeft aria-hidden="true" />
    </button>
  );
}

// "imagem" aparece antes do título (por exemplo, o logótipo da organização).
export default function PageHeader({ titulo, subtitulo, voltar = false, imagem, children }) {
  return (
    <header className="topo">
      {voltar && <BackButton />}
      {imagem}
      <div className="topo-texto">
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {children}
    </header>
  );
}
