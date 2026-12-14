import { useGoBack, useLoad } from '../hooks.js';
import { useToast } from '../toast.jsx';
import OrganizationForm from '../components/OrganizationForm.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';

export default function EditOrganizationPage() {
  const { dados: org, erro, recarregar, setDados } = useLoad('/organizations/mine');
  const voltar = useGoBack();
  const mostrar = useToast();

  function guardar(nova) {
    setDados(() => nova);
    // Uma organização rejeitada que corrige os dados volta à lista do admin.
    mostrar(org.estadoValidacao === 'rejeitada' ? 'Dados guardados. Pedimos outra vez a validação.' : 'Dados guardados.');
    voltar();
  }

  return (
    <>
      <PageHeader titulo="Dados da organização" voltar />
      {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
      {!org && !erro && <Loading />}
      {org && <div className="pagina"><OrganizationForm organizacao={org} onSave={guardar} /></div>}
    </>
  );
}
