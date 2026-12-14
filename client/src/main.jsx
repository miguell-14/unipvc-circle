import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { SessionProvider } from './session.jsx';
import { RealtimeProvider } from './realtime.jsx';
import { ToastProvider } from './toast.jsx';
import './styles/tokens.css';
import './styles/app.css';

// A ordem conta: o tempo real precisa de saber quem tem sessão iniciada, por
// isso está dentro do SessionProvider.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <RealtimeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </RealtimeProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>
);
