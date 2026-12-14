# UNIPVC Circle

Aplicação web para estudantes, núcleos e associação de estudantes da UNIPVC descobrirem e partilharem eventos, com avisos e comentários em tempo real. Projeto de grupo de Sistemas de Informação em Rede 2026/27.

**URL público:** https://unipvc-circle.onrender.com

## Estrutura

- `server/`: Express, Mongoose e Socket.IO (API em `/api/v1`). Dentro de `server/src/`:
  - `index.js`: arranca o servidor e liga as rotas;
  - `routes/`: um ficheiro por recurso (contas, organizações, eventos, feed);
  - `middleware/`: sessão, papéis, organização de quem publica e tratamento de erros;
  - `services/`: o que várias rotas partilham (formato dos eventos e notificações);
  - `realtime.js`: ligação e salas do Socket.IO;
  - `models/`: esquemas do Mongoose;
  - `utils/`: funções pequenas de apoio.
- `client/`: frontend em React + Vite. Nesta fase é só uma página de teste (iniciar sessão, ver o feed e receber eventos ao vivo); o servidor serve-a, por isso o URL é um só.
- `docs/api.md`: tabela de rotas da API v1.
- `docs/modelo-dados.md`: modelo de dados (diagrama Mermaid, relações e índices).
- `DECISIONS.md`: decisões do grupo e porquê.

## Correr localmente

1. `cd server`
2. `cp .env.example .env` e preencher o `.env` (ver variáveis abaixo).
3. `npm install`
4. `npm run seed`, só se a base ainda não tiver as contas e os eventos de demonstração.
5. `npm run dev`, abrir http://localhost:3000 e iniciar sessão com `estudante@demo.test` e o `DEMO_PASSWORD` do `.env`.

Outros comandos (dentro de `server/`):

- `npm run seed`: cria ou atualiza a conta de admin, dois estudantes, quatro organizações fictícias e 15 eventos (passados, a decorrer e futuros). As datas contam a partir do dia de hoje, por isso convém corrê-lo antes de cada sessão de testes. Usa a base do `MONGODB_URI`, que é a mesma do site público.
- `npm run test:api`: testa organizações, eventos, seguir, "Vou", feed e tempo real. Arranca o seu próprio servidor e usa uma base à parte, que apaga no fim, por isso não precisa de mais nada a correr nem mexe no site público.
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

- Build command: `cd server && npm install`
- Start command: `cd server && npm start`
- Variáveis de ambiente: `MONGODB_URI` e `JWT_SECRET`

Verificação: `GET /api/v1/health` deve responder `{"ok":true,...}`.
