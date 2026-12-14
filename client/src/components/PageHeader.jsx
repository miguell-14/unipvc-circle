import { useLocation, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';

export function BackButton() {
  const navigate = useNavigate();
  const location = useLocation();
  // key 'default': a pessoa abriu este ecrã diretamente por um link, por isso
  // não há para onde voltar dentro da app. Vai para o início.
  const voltar = () => (location.key === 'default' ? navigate('/') : navigate(-1));
  return (
    <button type="button" className="botao-redondo" onClick={voltar} aria-label="Voltar">
      <ArrowLeft aria-hidden="true" />
    </button>
  );
}

export default function PageHeader({ titulo, subtitulo, voltar = false, children }) {
  return (
    <header className="topo">
      {voltar && <BackButton />}
      <div className="topo-texto">
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {children}
    </header>
  );
}
