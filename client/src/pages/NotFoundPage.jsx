import { Link } from 'react-router';
import PageHeader from '../components/PageHeader.jsx';
import { Empty } from '../components/States.jsx';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader titulo="Página não encontrada" />
      <div className="pagina">
        <Empty titulo="Este endereço não existe">
          <p>O link pode estar incompleto ou já não ser válido.</p>
          <Link to="/" className="botao botao--principal">Ir para o início</Link>
        </Empty>
      </div>
    </>
  );
}
