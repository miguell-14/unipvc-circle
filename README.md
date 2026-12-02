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

Teste automático da mensagem entre dois clientes (com o servidor a correr): `npm run test:socket`.

## Variáveis de ambiente

Só os nomes; os valores ficam no `.env` local e no painel do serviço de deploy.

| Nome | Para que serve |
|---|---|
| `PORT` | Porta do servidor (o Render define-a sozinho) |
| `MONGODB_URI` | Connection string do MongoDB Atlas |

## Deploy

Render (Web Service), a partir da raiz do repositório:

- Build command: `cd server && npm install`
- Start command: `cd server && npm start`
- Variável de ambiente: `MONGODB_URI`

Verificação: `GET /api/v1/health` deve responder `{"ok":true,...}`.
