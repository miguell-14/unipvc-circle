import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Check, Star } from 'lucide-react';
import { api } from '../api.js';
import { useSession } from '../session.jsx';
import { useToast } from '../toast.jsx';

const BOTOES = [
  { tipo: 'vou', texto: 'Vou', Icone: Check },
  { tipo: 'interesse', texto: 'Tenho interesse', Icone: Star },
];

// Os botões "Vou" e "Tenho interesse". Só um pode estar ativo; tocar outra vez
// no que está ativo retira a marcação.
export default function AttendanceButtons({ evento, onChange }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mostrar = useToast();
  const [aEnviar, setAEnviar] = useState(false);

  async function marcar(tipo) {
    // Um visitante vai ao login e volta a este evento depois de entrar.
    if (!user) {
      navigate('/entrar', { state: { de: pathname } });
      return;
    }
    const caminho = `/events/${evento._id}/attendance`;
    setAEnviar(true);
    try {
      // A resposta traz as contagens e a marcação já atualizadas.
      onChange(evento.minhaPresenca === tipo
        ? await api(caminho, { metodo: 'DELETE' })
        : await api(caminho, { metodo: 'PUT', corpo: { tipo } }));
    } catch (erro) {
      mostrar(erro.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="presenca">
      {BOTOES.map(({ tipo, texto, Icone }) => (
        <button key={tipo} type="button" className={`botao botao--${tipo}`} disabled={aEnviar}
          aria-pressed={evento.minhaPresenca === tipo} onClick={() => marcar(tipo)}>
          <Icone aria-hidden="true" />{texto}
        </button>
      ))}
    </div>
  );
}
