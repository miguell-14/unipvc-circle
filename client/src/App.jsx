import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useSession } from './session.jsx';
import Layout from './components/Layout.jsx';
import { ErrorMessage, Loading } from './components/States.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import ConfirmPage from './pages/ConfirmPage.jsx';
import FeedPage from './pages/FeedPage.jsx';
import AgendaPage from './pages/AgendaPage.jsx';
import EventPage from './pages/EventPage.jsx';
import AnnouncementPage from './pages/AnnouncementPage.jsx';
import OrganizationsPage from './pages/OrganizationsPage.jsx';
import OrganizationPage from './pages/OrganizationPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import EditProfilePage from './pages/EditProfilePage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ManagePage from './pages/ManagePage.jsx';
import EditOrganizationPage from './pages/EditOrganizationPage.jsx';
import EventFormPage from './pages/EventFormPage.jsx';
import AnnouncementFormPage from './pages/AnnouncementFormPage.jsx';
import ValidatePage from './pages/ValidatePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// O ecrã inicial depende do papel de quem tem sessão iniciada.
function HomePage() {
  const { user } = useSession();
  if (!user) return <Navigate to="/entrar" replace />;
  if (user.papel === 'estudante') return <FeedPage />;
  return <Navigate to={user.papel === 'admin' ? '/validar' : '/gerir'} replace />;
}

// Envolve as rotas que só fazem sentido com sessão iniciada (ou só para um
// papel). Isto é para a pessoa não ver ecrãs que não são dela; quem protege os
// dados é a API, que responde 401 ou 403.
function RequireSession({ papel }) {
  const { user } = useSession();
  if (!user) return <Navigate to="/entrar" replace />;
  if (papel && user.papel !== papel) return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  const { user, erro, confirmar } = useSession();

  // Ainda a confirmar o token guardado. Sem esta espera, a página de login
  // aparecia por um instante a quem já tem sessão.
  if (user === undefined) {
    return <div className="app">{erro ? <ErrorMessage erro={erro} onRetry={confirmar} /> : <Loading />}</div>;
  }

  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/registar" element={<RegisterPage />} />
      <Route path="/recuperar" element={<ForgotPasswordPage />} />
      <Route path="/repor" element={<ResetPasswordPage />} />
      <Route path="/confirmar" element={<ConfirmPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/evento/:id" element={<EventPage />} />
        <Route path="/aviso/:id" element={<AnnouncementPage />} />
        <Route path="/organizacoes" element={<OrganizationsPage />} />
        <Route path="/organizacao/:id" element={<OrganizationPage />} />
        <Route element={<RequireSession />}>
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="/perfil/editar" element={<EditProfilePage />} />
        </Route>
        <Route element={<RequireSession papel="estudante" />}>
          <Route path="/avisos" element={<NotificationsPage />} />
        </Route>
        <Route element={<RequireSession papel="organizacao" />}>
          <Route path="/gerir" element={<ManagePage />} />
          <Route path="/gerir/dados" element={<EditOrganizationPage />} />
          <Route path="/gerir/evento/novo" element={<EventFormPage />} />
          <Route path="/gerir/evento/:id" element={<EventFormPage />} />
          <Route path="/gerir/evento/:id/aviso" element={<AnnouncementFormPage />} />
          <Route path="/gerir/aviso" element={<AnnouncementFormPage />} />
        </Route>
        <Route element={<RequireSession papel="admin" />}>
          <Route path="/validar" element={<ValidatePage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
