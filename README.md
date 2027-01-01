# UNIPVC Circle

Aplicação web para os estudantes da UNIPVC descobrirem os eventos dos núcleos e da associação de estudantes, num só sítio e em tempo real. Projeto de grupo de Sistemas de Informação em Rede 2026/27 (ESTG), de Miguel Miranda, João Gomes e Jorge Costa.

**URL público:** https://unipvc-circle.onrender.com (plano gratuito: depois de 15 minutos sem visitas, a primeira página pode demorar até um minuto a abrir)

## O que já faz

- **Estudante:** procura organizações no separador Explorar (pelo nome ou pelo tipo) e segue-as, recebe os eventos novos no feed sem recarregar, filtra a agenda por dia e categoria, marca "Vou" ou "Tenho interesse" (e vê quem mais marcou) e comenta os eventos ao vivo. No Perfil muda o nome, a fotografia (que aparece nos comentários) e a palavra-passe. No separador Avisos tem as novidades, as alterações e os cancelamentos, com um contador dos que estão por ler que sobe em tempo real.
- **Organização:** pede a validação e, depois de validada, publica, edita e cancela eventos, com uma fotografia ou o cartaz escolhidos no telemóvel (a organização enquadra-a numa moldura e a app reduz a imagem antes de a enviar). Envia avisos aos seguidores e, se forem sobre um evento, também a quem o marcou. Responde às perguntas nos comentários e pode apagá-los. Quando a hora ou o local de um evento mudam, ou quando é cancelado, quem o marcou é avisado sem a organização ter de fazer mais nada.
- **Administrador:** valida ou rejeita as organizações.
- **Visitante:** vê a agenda, os eventos, os comentários, os avisos e as organizações sem criar conta.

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
  - `routes/`: um ficheiro por recurso (contas, organizações, eventos, feed, comentários, avisos, notificações, imagens);
  - `middleware/`: sessão, papéis, organização de quem publica e tratamento de erros;
  - `services/`: o que várias rotas partilham (formato dos eventos e notificações);
  - `realtime.js`: ligação e salas do Socket.IO;
  - `models/`: esquemas do Mongoose;
  - `utils/`: funções pequenas de apoio.
- `server/scripts/`: dados de demonstração e testes.
- `client/`: frontend em React + Vite. O `npm run build` cria `client/dist`, que o Express serve, por isso o URL é um só. Dentro de `client/src/`:
  - `App.jsx`: que ecrã aparece em cada endereço e quem o pode ver;
  - `pages/`: um ficheiro por ecrã;
  - `components/`: peças usadas em vários ecrãs (cartão de evento, avisos, comentários, campos, navegação);
  - `api.js`: pedidos à API, com o token e os erros;
  - `session.jsx`, `realtime.jsx`, `notifications.jsx`, `toast.jsx`: sessão, Socket.IO, notificações por ler e mensagens no topo do ecrã;
  - `hooks.js`: carregar dados, relógio e formulários;
  - `format.js`: datas e nomes das categorias;
  - `styles/`: cores e medidas em `tokens.css`, o resto em `app.css`.

## Ecrãs

| Endereço | Quem vê | O que é |
|---|---|---|
| `/entrar`, `/registar` | visitantes | login e criação de conta (estudante ou organização) |
| `/confirmar`, `/recuperar`, `/repor` | visitantes | os links dos emails: confirmar o email e escolher uma palavra-passe nova |
| `/` | todos | o ecrã inicial de cada papel: feed, organização ou validação |
| `/agenda` | todos, mesmo sem conta | eventos por dia, com filtros (`?categoria=festas&dia=2026-12-17`) |
| `/evento/:id` | todos, mesmo sem conta | detalhe, avisos, "Vou", "Tenho interesse" e comentários ao vivo; a organização dona edita, avisa e cancela |
| `/aviso/:id` | todos, mesmo sem conta | um aviso, com o texto completo |
| `/organizacoes`, `/organizacao/:id` | todos, mesmo sem conta | lista, página e botão de seguir |
| `/avisos` | estudante | notificações, com as que estão por ler em destaque |
| `/perfil` | com sessão | eventos marcados e terminar sessão |
| `/gerir`, `/gerir/dados`, `/gerir/evento/...`, `/gerir/aviso` | organização | estado da validação, dados, eventos e avisos |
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

- `npm run seed`: cria ou atualiza a conta de admin, dois estudantes, quatro organizações fictícias, 15 eventos (passados, a decorrer e futuros), alguns comentários e três avisos, que ficam por ler. As datas contam a partir do dia de hoje, por isso convém corrê-lo antes de cada sessão de testes. Usa a base do `MONGODB_URI`, que é a mesma do site público.
- `npm run test:api`: testa organizações, eventos, seguir, "Vou", feed, notificações, avisos, comentários, imagens e tempo real. Arranca o seu próprio servidor e usa uma base à parte, que apaga no fim, por isso não precisa de mais nada a correr nem mexe no site público.
- `npm run test:socket [url]`: testa a ligação em tempo real, com e sem sessão iniciada (com o servidor a correr).
- `npm run test:auth [url]`: testa o registo inválido, o login, o 401 e o 403 (com o servidor a correr). Não cria contas, para não enviar emails; o login usa as contas do seed (precisa do `DEMO_PASSWORD`).

Sem `url`, o `test:socket` e o `test:auth` usam http://localhost:3000. Para testar o site público: `npm run test:auth https://unipvc-circle.onrender.com`.

### Contas de demonstração

Criadas pelo `npm run seed`, todas com a palavra-passe `DEMO_PASSWORD` do `.env`:

| Email | Papel |
|---|---|
| `estudante@demo.test` | estudante que segue o Núcleo de Informática e a Associação Maré Alta |
| `estudante2@demo.test` | estudante que não segue ninguém |
| `organizacao@demo.test` | gere o Núcleo de Informática |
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
| `BREVO_API_KEY`, `EMAIL_FROM` | Chave da API do Brevo e remetente confirmado no Brevo, para os emails de confirmação e de recuperação da palavra-passe. Sem elas, no computador o email aparece no terminal; no Render o pedido dá erro |
| `APP_URL` | Opcional: o endereço do site nos links dos emails. No Render não é preciso, porque a app usa o `RENDER_EXTERNAL_URL`, que o Render define sozinho; no computador é `http://localhost:PORT` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Conta de admin criada pelo `npm run seed`. Só no `.env` local |
| `DEMO_PASSWORD` | Palavra-passe das contas de demonstração criadas pelo seed. Só no `.env` local. Tem de ser igual para todos os elementos do grupo: a base é a mesma, e cada `npm run seed` volta a gravar esta palavra-passe |

## API

Todos os caminhos começam por `/api/v1` e trocam JSON, exceto o envio e a leitura das imagens. A sessão vai no cabeçalho `Authorization: Bearer <token>`, com o token devolvido pelo registo ou pelo login (válido 7 dias).

| Verbo | Caminho | Quem pode | O que faz |
|---|---|---|---|
| POST | `/auth/register` | todos | cria uma conta de estudante ou de organização, só com email do IPVC (`@ipvc.pt` ou de uma escola, como `@estg.ipvc.pt`), e envia o link de confirmação (válido 24 horas). Não inicia sessão |
| POST | `/auth/login` | todos | inicia sessão (403 com `codigo: "email_por_confirmar"` se o email ainda não foi confirmado) |
| POST | `/auth/confirm` | todos | com o token do link, confirma o email e inicia sessão |
| POST | `/auth/confirm/resend` | todos | envia outra vez o link de confirmação (responde 204 exista ou não a conta) |
| POST | `/auth/password/forgot` | todos | envia por email um link para escolher uma palavra-passe nova, válido 1 hora (responde 204 exista ou não a conta) |
| POST | `/auth/password/reset` | todos | com o token do link, muda a palavra-passe e inicia sessão (cada link serve uma vez) |
| GET | `/users/me` | com sessão | dados da própria conta |
| PATCH | `/users/me` | com sessão | muda o nome e a fotografia de perfil |
| PATCH | `/users/me/password` | com sessão | muda a palavra-passe (pede a atual) |
| GET | `/users/me/follows` | estudante | organizações que segue |
| GET | `/users/me/attendances` | estudante | eventos que marcou e ainda não terminaram; com `anteriores=true`, os últimos 20 que já terminaram |
| GET | `/organizations` | todos | organizações validadas (filtro `tipo`); o admin também filtra por `estado` |
| GET | `/organizations/mine` | organização | a própria organização |
| GET | `/organizations/:id` | todos | uma organização, com o número de seguidores |
| POST | `/organizations` | organização | cria a organização, que fica à espera de validação |
| PATCH | `/organizations/:id` | organização dona | muda os dados |
| PATCH | `/organizations/:id/validation` | admin | valida ou rejeita |
| PUT, DELETE | `/organizations/:id/follow` | estudante | segue ou deixa de seguir |
| GET | `/feed` | estudante | eventos das organizações que segue, do mais recente para o mais antigo |
| GET | `/events` | todos | agenda, só de organizações validadas (filtros `q`, que procura no título sem contar acentos, `anteriores=true`, só os que já terminaram, do mais recente para o mais antigo, `categoria`, `organizacao`, `estado`, `desde`, `ate`, `pagina`, `limite`) |
| GET | `/events/:id` | todos | um evento, com as contagens |
| POST | `/events` | organização validada | publica um evento e avisa os seguidores |
| PATCH | `/events/:id` | organização dona | muda os dados; se mudar a hora ou o local, avisa quem o marcou |
| POST | `/events/:id/cancel` | organização dona | cancela, com o motivo, e avisa |
| DELETE | `/events/:id` | organização dona | apaga o evento, só se ninguém o marcou, comentou ou recebeu avisos dele (senão 409: tem de cancelar) |
| PUT, DELETE | `/events/:id/attendance` | estudante | marca ou desmarca "Vou" ou "Tenho interesse" |
| GET | `/events/:id/attendees` | com sessão | quem marcou "Vou" e quem marcou "Tenho interesse" (só o nome e a fotografia) |
| GET | `/events/:id/comments` | todos | comentários, 20 de cada vez (`antes` pede os anteriores) |
| POST | `/events/:id/comments` | com sessão | comenta |
| DELETE | `/comments/:id` | autor, organização do evento ou admin | apaga um comentário |
| GET | `/announcements` | todos | avisos, 20 de cada vez (filtros `organizacao` e `evento`; `antes` pede os anteriores) |
| GET | `/announcements/:id` | todos | um aviso |
| POST | `/announcements` | organização validada | envia um aviso aos seguidores; se for sobre um evento seu, também a quem o marcou |
| GET | `/notifications` | com sessão | as próprias notificações, 20 de cada vez, e quantas estão por ler |
| PATCH | `/notifications/read-all` | com sessão | marca todas como lidas |
| PATCH | `/notifications/:id/read` | com sessão | marca uma como lida |
| POST | `/images` | com sessão | envia uma imagem (o corpo é o próprio ficheiro, JPEG, PNG ou WebP, até 1 MB; 30 por conta a cada 24 horas) e devolve o caminho para pôr no evento, no logótipo ou na fotografia de perfil |
| GET | `/images/:id` | todos | a imagem |
| GET | `/health` | todos | estado do servidor e da ligação à base de dados |

Os erros têm todos o mesmo formato, `{ "erro": "...", "detalhes": { "campo": "..." } }`, com um destes códigos: 400 (dados inválidos), 401 (sem sessão), 403 (sem permissão), 404 (não existe), 409 (conflito, por exemplo um email repetido ou um evento já cancelado), 413 (imagem com mais de 1 MB) ou 429 (demasiadas imagens num dia).

### Tempo real

A ligação Socket.IO usa o mesmo token e é recusada sem ele. Cada utilizador está na sala `user:ID`. Quem abre a página de um evento entra na sala `event:ID` e sai quando a fecha.

| Evento | Quem recebe | Quando |
|---|---|---|
| `event:new` | os seguidores da organização | é publicado um evento |
| `notification:new` | o destinatário | um evento é publicado, alterado ou cancelado, uma organização envia um aviso ou há resposta à validação |
| `comment:new`, `comment:deleted` | quem tem a página do evento aberta | alguém comenta ou apaga um comentário |
| `attendance:update` | quem tem a página do evento aberta | alguém marca ou desmarca "Vou" ou "Tenho interesse" (leva as contagens novas) |

## Modelo de dados

```mermaid
erDiagram
    User ||--o| Organization : "é dono de"
    User ||--o{ Follow : "segue"
    Organization ||--o{ Follow : "é seguida"
    Organization ||--o{ Event : "publica"
    User ||--o{ Attendance : "marca"
    Event ||--o{ Attendance : "recebe"
    User ||--o{ Comment : "escreve"
    Event ||--o{ Comment : "tem"
    Organization ||--o{ Announcement : "publica"
    Event |o--o{ Announcement : "pode ter"
    User ||--o{ Notification : "recebe"
    User ||--o{ Image : "envia"
```

| Modelo | O que guarda |
|---|---|
| `User` | nome, email, se o email já foi confirmado, hash da palavra-passe, fotografia de perfil (opcional) e papel (`estudante`, `organizacao` ou `admin`) |
| `EmailToken` | um link enviado por email (confirmar o email ou repor a palavra-passe): só o hash do token, o utilizador e a validade. O MongoDB apaga-o sozinho quando expira |
| `Organization` | nome, descrição, tipo, logótipo, estado da validação e a conta que a gere (uma organização por conta) |
| `Event` | título, descrição, categoria, início, fim, local, imagem, organização e estado (`ativo` ou `cancelado`, com o motivo) |
| `Image` | uma imagem enviada pela app: os bytes, o tipo e quem a enviou. O evento, a organização e o utilizador guardam só o caminho (`/api/v1/images/<id>`) ou um link `https` |
| `Follow` | que estudante segue que organização (um índice único impede repetidos) |
| `Attendance` | o "Vou" ou o "Tenho interesse" de um estudante num evento (só um por evento) |
| `Comment` | evento, autor e texto |
| `Announcement` | aviso de uma organização, geral ou sobre um evento |
| `Notification` | destinatário, tipo, texto, o documento a que se refere e se já foi lida |

## Deploy

Render (Web Service), a partir da raiz do repositório. Cada merge na `main` faz um deploy novo.

- Build command: `cd client && npm install && npm run build && cd ../server && npm install`
- Start command: `cd server && npm start`
- Variáveis de ambiente: `MONGODB_URI`, `JWT_SECRET`, `BREVO_API_KEY` e `EMAIL_FROM`

Verificação: `GET /api/v1/health` deve responder `{"ok":true,...}` e a página inicial deve mostrar o login. Se aparecer "Falta construir o frontend", o build command está incompleto.
