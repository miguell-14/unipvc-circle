// Todos os pedidos à API passam por aqui: junta o token, converte o JSON e
// transforma as respostas de erro em exceções.

const CHAVE = 'circle.token';

export const readToken = () => localStorage.getItem(CHAVE);
export const saveToken = (token) => localStorage.setItem(CHAVE, token);
export const removeToken = () => localStorage.removeItem(CHAVE);

// O session.jsx regista aqui o que fazer quando o token deixa de ser aceite.
let sessaoExpirada = () => {};
export const onSessionExpired = (fn) => { sessaoExpirada = fn; };

// "detalhes" tem a mensagem de cada campo, quando o erro é de validação.
// "codigo" distingue alguns erros, por exemplo "email_por_confirmar" no login.
export class ApiError extends Error {
  constructor(status, { erro, detalhes = {}, codigo }) {
    super(erro);
    this.status = status;
    this.detalhes = detalhes;
    this.codigo = codigo;
  }
}

// api('/events')
// api('/events', { metodo: 'POST', corpo: { titulo: '...' } })
// api('/images', { metodo: 'POST', corpo: ficheiro }): um ficheiro (Blob) vai
// tal como está, com o seu tipo (por exemplo image/jpeg), e não como JSON.
export async function api(caminho, { metodo = 'GET', corpo } = {}) {
  const token = readToken();
  const ficheiro = corpo instanceof Blob;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (corpo) headers['Content-Type'] = ficheiro ? corpo.type : 'application/json';

  let res;
  try {
    res = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers,
      body: corpo && (ficheiro ? corpo : JSON.stringify(corpo)),
    });
  } catch {
    throw new ApiError(0, { erro: 'Sem ligação ao servidor. Confirma a tua internet e tenta outra vez.' });
  }

  // 204: correu bem e não há nada para ler (por exemplo, ao apagar).
  if (res.status === 204) return null;

  // Se o servidor estiver em baixo, o Render responde com uma página HTML.
  const json = await res.json().catch(() => ({ erro: 'O servidor não está a responder. Tenta daqui a pouco.' }));
  if (!res.ok) {
    // 401 com token: a sessão expirou. (Sem token, é um login falhado.)
    if (res.status === 401 && token) sessaoExpirada();
    throw new ApiError(res.status, json);
  }
  return json;
}
