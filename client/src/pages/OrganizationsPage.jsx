import { Link } from 'react-router';
import { TIPOS } from '../format.js';
import { useLoad } from '../hooks.js';
import { useSession } from '../session.jsx';
import FollowButton from '../components/FollowButton.jsx';
import OrgAvatar from '../components/OrgAvatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';

export default function OrganizationsPage() {
  const { user } = useSession();
  const { dados: organizacoes, erro, recarregar } = useLoad('/organizations');
  // Só os estudantes seguem organizações; para os outros não se pede nada.
  const seguidas = useLoad(user?.papel === 'estudante' ? '/users/me/follows' : null);

  const segue = (org) => seguidas.dados?.some((s) => s._id === org._id) ?? false;
  const atualizar = (org, aSeguir) =>
    seguidas.setDados((atuais = []) => (aSeguir ? [...atuais, org] : atuais.filter((s) => s._id !== org._id)));

  // Espera também pelas seguidas, para os botões não mudarem à frente da pessoa.
  const aEspera = user?.papel === 'estudante' && !seguidas.dados && !seguidas.erro;

  return (
    <>
      {/* Para o estudante não é um separador: chega aqui pelo feed e precisa de voltar. */}
      <PageHeader titulo="Organizações" subtitulo="Segue as que te interessam e recebe os eventos no feed"
        voltar={user?.papel === 'estudante'} />
      {erro && <ErrorMessage erro={erro} onRetry={recarregar} />}
      {!erro && (!organizacoes || aEspera) && <Loading />}
      {organizacoes && !aEspera && (
        <div className="pagina">
          {organizacoes.map((org) => (
            <div key={org._id} className="cartao organizacao">
              <Link to={`/organizacao/${org._id}`}>
                <OrgAvatar organizacao={org} />
                <span><strong>{org.nome}</strong>{TIPOS[org.tipo]}</span>
              </Link>
              <FollowButton organizacao={org} aSeguir={segue(org)} onChange={({ aSeguir }) => atualizar(org, aSeguir)} />
            </div>
          ))}
          {organizacoes.length === 0 && (
            <Empty titulo="Ainda não há organizações">
              <p>Assim que um núcleo for validado, aparece aqui.</p>
            </Empty>
          )}
        </div>
      )}
    </>
  );
}
