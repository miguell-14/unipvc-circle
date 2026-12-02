# UNIPVC Circle

Aplicação web para estudantes, núcleos e associação de estudantes da UNIPVC descobrirem e partilharem eventos, com avisos e comentários em tempo real. Projeto de grupo de Sistemas de Informação em Rede 2026/27.

**URL público:** https://unipvc-circle.onrender.com

## Estrutura

- `server/`: Express, Mongoose e Socket.IO (API em `/api/v1`).
- `client/`: frontend em React + Vite. Nesta fase é só uma página de teste de ligação; o servidor serve-a, por isso o URL é um só.
- `docs/api.md`: tabela de rotas da API v1.
- `docs/modelo-dados.md`: modelo de dados (diagrama Mermaid, relações e índices).
- `DECISIONS.md`: decisões do grupo e porquê.

## Correr localmente

1. `cd server`
2. `cp .env.example .env` e preencher o `.env` (ver variáveis abaixo).
3. `npm install`
4. `npm run dev` e abrir http://localhost:3000 em dois separadores.

Outros comandos (dentro de `server/`):

- `npm run seed`: cria ou atualiza a conta de admin e as contas de demonstração `estudante@demo.test` e `organizacao@demo.test`. Usa a base do `MONGODB_URI`, que é a mesma do site público.
- `npm run test:socket [url]`: testa uma mensagem entre dois clientes Socket.IO (com o servidor a correr).
- `npm run test:auth [url]`: testa o registo, o login, o 401 e o 403 (com o servidor a correr). Cada execução cria uma conta de teste `teste-...@teste.test`.

Sem `url`, os testes usam http://localhost:3000. Para testar o site público: `npm run test:auth https://unipvc-circle.onrender.com`.

## Variáveis de ambiente

Só os nomes; os valores ficam no `.env` local e no painel do serviço de deploy.

| Nome | Para que serve |
|---|---|
| `PORT` | Porta do servidor (o Render define-a sozinho) |
| `MONGODB_URI` | Connection string do MongoDB Atlas |
| `JWT_SECRET` | Segredo que assina os tokens de login, com pelo menos 32 caracteres. Sem ele o servidor não arranca. Gerar com `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` e usar um diferente no Render |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Conta de admin criada pelo `npm run seed`. Só no `.env` local |
| `DEMO_PASSWORD` | Palavra-passe das contas de demonstração criadas pelo seed. Só no `.env` local |

## Deploy

Render (Web Service), a partir da raiz do repositório:

- Build command: `cd server && npm install`
- Start command: `cd server && npm start`
- Variáveis de ambiente: `MONGODB_URI` e `JWT_SECRET`

Verificação: `GET /api/v1/health` deve responder `{"ok":true,...}`.
