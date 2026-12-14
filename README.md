# UNIPVC Circle

Aplicação web para os estudantes da UNIPVC descobrirem os eventos dos núcleos e da associação de estudantes, num só sítio e em tempo real. Projeto de grupo de Sistemas de Informação em Rede 2026/27 (ESTG), de Miguel Miranda, João Gomes e Jorge Costa.

**URL público:** https://unipvc-circle.onrender.com (plano gratuito: depois de algum tempo sem visitas, a primeira página demora a abrir)

## O que já faz

- **Estudante:** segue organizações, recebe os eventos novos no feed sem recarregar, filtra a agenda por dia e categoria, marca "Vou" ou "Tenho interesse" e comenta os eventos ao vivo.
- **Organização:** pede a validação e, depois de validada, publica, edita e cancela eventos. Responde às perguntas nos comentários e pode apagá-los. Quem marcou um evento é avisado, se tiver a app aberta, quando a hora ou o local mudam ou quando é cancelado.
- **Administrador:** valida ou rejeita as organizações.
- **Visitante:** vê a agenda, os eventos, os comentários e as organizações sem criar conta.

**Por fazer:** avisos escritos pela organização e lista de notificações. Os modelos e as rotas já estão definidos em [docs/api.md](docs/api.md).

## Tecnologias

| Parte | Tecnologia |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Node.js, Express |
| Base de dados | MongoDB Atlas, com Mongoose |
| Tempo real | Socket.IO |
| Autenticação | JWT e bcrypt |
| Deploy | Render |

## Estrutura

- `server/`: Express, Mongoose e Socket.IO (API em `/api/v1`). Dentro de `server/src/`:
  - `index.js`: arranca o servidor e liga as rotas;
  - `routes/`: um ficheiro por recurso (contas, organizações, eventos, feed, comentários);
  - `middleware/`: sessão, papéis, organização de quem publica e tratamento de erros;
  - `services/`: o que várias rotas partilham (formato dos eventos e notificações);
  - `realtime.js`: ligação e salas do Socket.IO;
  - `models/`: esquemas do Mongoose;
  - `utils/`: funções pequenas de apoio.
- `client/`: frontend em React + Vite. O `npm run build` cria `client/dist`, que o Express serve, por isso o URL é um só. Dentro de `client/src/`:
  - `App.jsx`: que ecrã aparece em cada endereço e quem o pode ver;
  - `pages/`: um ficheiro por ecrã;
  - `components/`: peças usadas em vários ecrãs (cartão de evento, campos, navegação);
  - `api.js`: pedidos à API, com o token e os erros;
  - `session.jsx`, `realtime.jsx`, `toast.jsx`: sessão, Socket.IO e avisos no topo do ecrã;
  - `hooks.js`: carregar dados, relógio e formulários;
  - `format.js`: datas e nomes das categorias;
  - `styles/`: cores e medidas em `tokens.css`, o resto em `app.css`.
- [docs/api.md](docs/api.md): tabela de rotas da API v1.
- [docs/modelo-dados.md](docs/modelo-dados.md): modelo de dados (diagrama Mermaid, relações e índices).
- [DECISIONS.md](DECISIONS.md): decisões do grupo e porquê.

## Ecrãs

| Endereço | Quem vê | O que é |
|---|---|---|
| `/entrar`, `/registar` | visitantes | login e criação de conta (estudante ou organização) |
| `/` | todos | o ecrã inicial de cada papel: feed, organização ou validação |
| `/agenda` | todos, mesmo sem conta | eventos por dia, com filtros (`?categoria=festas&dia=2026-12-17`) |
| `/evento/:id` | todos, mesmo sem conta | detalhe, "Vou", "Tenho interesse" e comentários ao vivo; a organização dona edita e cancela |
| `/organizacoes`, `/organizacao/:id` | todos, mesmo sem conta | lista, página e botão de seguir |
| `/perfil` | com sessão | eventos marcados e terminar sessão |
| `/gerir`, `/gerir/dados`, `/gerir/evento/...` | organização | estado da validação, dados e eventos |
| `/validar` | admin | pedidos de validação |

## Correr localmente

É preciso o Node 22.22 ou mais recente.

1. `cd server`
2. `cp .env.example .env` e preencher o `.env` (ver variáveis abaixo).
3. `npm install`
4. `npm run seed`, só se a base ainda não tiver as contas e os eventos de demonstração.
5. `npm run dev`. O servidor fica em http://localhost:3000.

Depois, noutro terminal, uma destas duas opções:

- **Para mexer no frontend:** `cd client`, `npm install` e `npm run dev`. Abrir http://localhost:5173. O ecrã atualiza-se ao gravar cada ficheiro, e o Vite passa os pedidos da API ao servidor da porta 3000.
- **Só para usar a app:** `cd client`, `npm install` e `npm run build`. Abrir http://localhost:3000. É assim que o site público funciona. Depois de mudar o frontend é preciso repetir o `npm run build`.

Iniciar sessão com `estudante@demo.test` e o `DEMO_PASSWORD` do `.env`.

Outros comandos (dentro de `server/`):

- `npm run seed`: cria ou atualiza a conta de admin, dois estudantes, quatro organizações fictícias, 15 eventos (passados, a decorrer e futuros) e alguns comentários. As datas contam a partir do dia de hoje, por isso convém corrê-lo antes de cada sessão de testes. Usa a base do `MONGODB_URI`, que é a mesma do site público.
- `npm run test:api`: testa organizações, eventos, seguir, "Vou", feed, comentários e tempo real. Arranca o seu próprio servidor e usa uma base à parte, que apaga no fim, por isso não precisa de mais nada a correr nem mexe no site público.
- `npm run test:socket [url]`: testa a ligação em tempo real, com e sem sessão iniciada (com o servidor a correr).
- `npm run test:auth [url]`: testa o registo, o login, o 401 e o 403 (com o servidor a correr). Cada execução cria uma conta de teste `teste-...@teste.test`.

Sem `url`, o `test:socket` e o `test:auth` usam http://localhost:3000. Para testar o site público: `npm run test:auth https://unipvc-circle.onrender.com`.

### Contas de demonstração

Criadas pelo `npm run seed`, todas com a palavra-passe `DEMO_PASSWORD` do `.env`:

| Email | Papel |
|---|---|
| `estudante@demo.test` | estudante que segue o Núcleo Byte e a Associação Maré Alta |
| `estudante2@demo.test` | estudante que não segue ninguém |
| `organizacao@demo.test` | gere o Núcleo Byte |
| `traco@demo.test` | gere o Núcleo Traço |
| `marealta@demo.test` | gere a Associação Maré Alta |
| `ventonorte@demo.test` | gere o Clube Vento Norte |

## Variáveis de ambiente

Só os nomes; os valores ficam no `.env` local e no painel do serviço de deploy.

| Nome | Para que serve |
|---|---|
| `PORT` | Porta do servidor (o Render define-a sozinho) |
| `MONGODB_URI` | Connection string do MongoDB Atlas |
| `JWT_SECRET` | Segredo que assina os tokens de login, com pelo menos 32 caracteres. Sem ele o servidor não arranca. Gerar com `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` e usar um diferente no Render |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Conta de admin criada pelo `npm run seed`. Só no `.env` local |
| `DEMO_PASSWORD` | Palavra-passe das contas de demonstração criadas pelo seed. Só no `.env` local. Tem de ser igual para todos os elementos do grupo: a base é a mesma, e cada `npm run seed` volta a gravar esta palavra-passe |

## Deploy

Render (Web Service), a partir da raiz do repositório:

- Build command: `cd client && npm install && npm run build && cd ../server && npm install`
- Start command: `cd server && npm start`
- Variáveis de ambiente: `MONGODB_URI` e `JWT_SECRET`

Verificação: `GET /api/v1/health` deve responder `{"ok":true,...}` e a página inicial deve mostrar o login. Se aparecer "Falta construir o frontend", o build command está incompleto.
