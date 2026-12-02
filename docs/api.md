# API v1: tabela de rotas

Rotas REST planeadas para o UNIPVC Circle. Só funcionam as que estão marcadas com **Já implementada**; as outras ainda estão por fazer. Esta tabela é o contrato entre o backend e o frontend: se uma rota mudar durante a implementação, a tabela é atualizada no mesmo Pull Request.

O modelo de dados está em [modelo-dados.md](modelo-dados.md) e os esquemas em `server/src/models/`.

## Convenções

- **Base:** todos os caminhos são relativos a `/api/v1`. Em produção: `https://unipvc-circle.onrender.com/api/v1`.
- **Formato:** JSON nos pedidos e nas respostas.
- **Autenticação:** cabeçalho `Authorization: Bearer <token>`. O token é um JWT com `{ id, papel }`, válido durante 7 dias, devolvido pelo registo e pelo login.
- **Datas:** ISO 8601 em UTC, por exemplo `2026-12-10T21:00:00.000Z`. O frontend converte para a hora de Portugal.
- **Ids:** `_id` do MongoDB (24 caracteres hexadecimais).
- **Nomes dos campos:** são os dos modelos (`titulo`, `inicio`, `organizacao`...). Todos os documentos trazem também `_id`, `createdAt`, `updatedAt` e `__v` (versão interna do Mongoose, que o frontend ignora).
- **Coluna "Resposta":** `event` é um documento Event em JSON e `[event]` é uma lista deles. "Preenchida" quer dizer que a referência vem com os dados do outro documento (`populate`) e não só com o id. Há exemplos completos em [Exemplos de respostas](#exemplos-de-respostas), que o frontend pode usar como dados falsos.
- **Query:** os parâmetros de query aparecem na coluna "Corpo do pedido", porque esses pedidos não têm corpo.

### Papéis

| Na coluna "Papel" | Quem pode fazer o pedido |
|---|---|
| público | qualquer pessoa, sem token |
| público (token opcional) | qualquer pessoa; com token, a resposta inclui dados do próprio (`aSeguir`, `minhaPresenca`) |
| autenticado | qualquer utilizador com token válido |
| `estudante`, `organizacao`, `admin` | só utilizadores com esse papel |
| `organizacao` (dona) | papel `organizacao` e dono do recurso: da organização, ou da organização que publicou o evento |
| `organizacao` (validada) | papel `organizacao` e a sua organização tem `estadoValidacao: "validada"` |

### Códigos de resposta

| Código | Quando |
|---|---|
| 200 | pedido bem-sucedido |
| 201 | recurso criado (POST) |
| 204 | bem-sucedido, sem corpo na resposta |
| 400 | corpo inválido (falha nas validações do modelo) ou id mal formado |
| 401 | sem token, token inválido ou expirado; email ou palavra-passe errados no login |
| 403 | token válido mas sem permissão: papel errado, não é o dono, ou organização ainda não validada |
| 404 | o recurso não existe |
| 409 | conflito com o estado atual: email ou nome já usado, evento cancelado |
| 500 | erro inesperado no servidor |

Todos os erros têm o mesmo formato:

```json
{ "erro": "Dados inválidos.", "detalhes": { "titulo": "O título é obrigatório." } }
```

`detalhes` só aparece nos 400 de validação; as mensagens vêm das validações dos modelos. Um email ou nome repetido não é apanhado pelas validações: o MongoDB devolve o erro `11000` do índice único e a rota converte-o em 409.

## Estado do servidor

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/health` | público | — | 200 `{ ok, db, uptime }`. Já implementada |

## Autenticação

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| POST | `/auth/register` | público | `{ nome, email, password, papel? }`. `papel` é `estudante` (por omissão) ou `organizacao`. `password` com pelo menos 8 caracteres e no máximo 72 bytes | 201 `{ token, user }`. 400 com `detalhes` de todos os campos errados. 409 se o email já existe. **Já implementada** |
| POST | `/auth/login` | público | `{ email, password }` | 200 `{ token, user }`. 400 se faltar o email ou a palavra-passe. 401 com a mesma mensagem quer o email não exista, quer a palavra-passe esteja errada. **Já implementada** |

- Ninguém se regista como `admin`: um pedido com `papel: "admin"` dá 400. A conta de admin é criada à parte (por exemplo, com um script de seed).
- A mensagem do 401 no login é igual nos dois casos para não revelar que emails estão registados.
- O limite de 72 bytes existe porque o bcrypt ignora o que vem a seguir. As letras com acento ocupam 2 bytes.
- `user` nunca inclui o `passwordHash` (ver `server/src/models/User.js`).

## Utilizadores

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/users/me` | autenticado | — | 200 `user`. **Já implementada** |
| PATCH | `/users/me` | autenticado | `{ nome?, password?, passwordAtual? }`. Para mudar a palavra-passe é obrigatório enviar a atual | 200 `user`. 400 se `passwordAtual` estiver errada |
| GET | `/users` | `admin` | Query opcional: `papel` | 200 `[user]` |
| PATCH | `/users/:id` | `admin` | `{ papel }` | 200 `user` |

## Organizações

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/organizations` | público | Query opcional: `tipo` (`nucleo` ou `associacao`) | 200 `[organization]`, só as validadas |
| GET | `/organizations?estado=pendente` | `admin` | Query: `estado` (`pendente`, `validada` ou `rejeitada`) | 200 `[organization]` nesse estado. Sem papel `admin`, `estado` é ignorado |
| GET | `/organizations/mine` | `organizacao` | — | 200 `organization` do utilizador, em qualquer estado. 404 se ainda não criou nenhuma. **Já implementada** |
| GET | `/organizations/:id` | público (token opcional) | — | 200 `organization` com `seguidores` (número) e `aSeguir` (`true`/`false`; sempre `false` sem token). 404 se não estiver validada, exceto para o dono e o admin |
| POST | `/organizations` | `organizacao` | `{ nome, descricao?, tipo }` | 201 `organization` com `estadoValidacao: "pendente"`. 409 se o utilizador já tem uma organização ou se o nome já existe |
| PATCH | `/organizations/:id` | `organizacao` (dona) | `{ nome?, descricao? }` | 200 `organization` |
| PATCH | `/organizations/:id/validation` | `admin` | `{ estado }`: `validada` ou `rejeitada` | 200 `organization`. Notifica o dono (`organizacao_validada` ou `organizacao_rejeitada`) |

- Cada conta `organizacao` gere no máximo uma organização (índice único em `dono`). Por isso as rotas de eventos e avisos descobrem a organização a partir do token.
- No Express, `/organizations/mine` tem de ser declarada **antes** de `/organizations/:id`. Caso contrário, o Express trata `mine` como se fosse um id.

## Seguir organizações

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| PUT | `/organizations/:id/follow` | `estudante` | — | 200 `{ aSeguir: true, seguidores }`. 404 se a organização não existe ou não está validada |
| DELETE | `/organizations/:id/follow` | `estudante` | — | 200 `{ aSeguir: false, seguidores }` |
| GET | `/users/me/follows` | `estudante` | — | 200 `[organization]` que o estudante segue |

- Usamos `PUT` e não `POST` porque seguir é **idempotente**: repetir o pedido deixa tudo igual, e o índice único de Follow impede duplicados. Pela mesma razão, deixar de seguir uma organização que não se segue também responde 200.
- A resposta traz `seguidores` para o ecrã atualizar o contador sem fazer outro pedido.

## Eventos

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/events` | público (token opcional) | Query opcional: `categoria`, `organizacao`, `estado`, `desde`, `ate` | 200 `[event]` por ordem de `inicio`, com `organizacao` preenchida (`nome`, `tipo`) e `contagens: { vou, interesse }`. Sem `desde`, começa no início do dia de hoje |
| GET | `/events/:id` | público (token opcional) | — | 200 `event` com `organizacao` preenchida, `contagens: { vou, interesse }` e `minhaPresenca` (`vou`, `interesse` ou `null`) |
| POST | `/events` | `organizacao` (validada) | `{ titulo, descricao?, categoria, inicio, fim?, local }` | 201 `event`. Envia `event:new` aos seguidores e cria notificações `evento_novo`. 403 se a organização não estiver validada |
| PATCH | `/events/:id` | `organizacao` (dona) | Qualquer parte de `{ titulo, descricao, categoria, inicio, fim, local }` | 200 `event`. 409 se o evento estiver cancelado |
| POST | `/events/:id/cancel` | `organizacao` (dona) | `{ motivoCancelamento }` | 200 `event` com `estado: "cancelado"`. Notifica quem marcou "Vou" ou "Tenho interesse" (`evento_cancelado`). 409 se já estava cancelado |

- `GET /events` é a agenda com filtros. `categoria` aceita `festas`, `desporto`, `cultura` ou `academico`. `estado` aceita `ativo` ou `cancelado`; sem `estado`, vêm os dois (o frontend mostra os cancelados com o motivo).
- A organização do evento vem do token, nunca do corpo. O PATCH ignora `organizacao` e `estado`.
- O PATCH deve carregar o evento, aplicar as alterações com `evento.set(...)` e gravar com `evento.save()`. Assim corre a validação de que `fim` é depois de `inicio`; com `findByIdAndUpdate` essa validação não teria acesso ao `inicio`.
- Cancelar é uma ação própria (`POST .../cancel`) e não um PATCH ao `estado`, porque tem regras próprias: o motivo é obrigatório, há notificações e não se pode anular o cancelamento. Não há `DELETE`: um evento cancelado continua visível.

## "Vou" e "Tenho interesse"

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| PUT | `/events/:id/attendance` | `estudante` | `{ tipo }`: `vou` ou `interesse` | 200 `{ minhaPresenca, contagens: { vou, interesse } }`. 409 se o evento estiver cancelado |
| DELETE | `/events/:id/attendance` | `estudante` | — | 200 `{ minhaPresenca: null, contagens: { vou, interesse } }` |
| GET | `/users/me/attendances` | `estudante` | Query opcional: `tipo` (`vou` ou `interesse`) | 200 `[{ tipo, evento }]` com `evento` preenchido, por ordem de início do evento. É a "minha agenda" |

- O `PUT` cria ou substitui (upsert): passar de "Tenho interesse" para "Vou" altera o mesmo registo. O índice único em (utilizador, evento) garante que nunca há dois registos.

## Feed

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/feed` | `estudante` | Query opcional: `limite` (por omissão 20, máximo 50), `antes` (data) | 200 `[event]` das organizações seguidas que começam hoje ou depois, dos publicados mais recentemente para os mais antigos. Mesmo formato que `GET /events` |

- O feed é ordenado por publicação (`createdAt`) e não por `inicio`, para bater certo com o tempo real: um `event:new` entra no topo da lista. Para ver os eventos por data, usa-se a agenda (`GET /events`).
- Para carregar mais, o frontend envia em `antes` o `createdAt` do último evento que recebeu.

## Comentários

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/events/:id/comments` | público | — | 200 `[comment]` do mais antigo para o mais recente, com `autor` preenchido (`nome`, `papel`) |
| POST | `/events/:id/comments` | autenticado | `{ texto }`, de 1 a 500 caracteres | 201 `comment` com `autor` preenchido. Envia `comment:new` para a sala `event:ID` |
| DELETE | `/comments/:id` | autor do comentário ou `admin` | — | 204 |

- Qualquer papel pode comentar, para a organização poder responder a perguntas no próprio evento.

## Avisos

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/announcements` | público | Query: `organizacao` e/ou `evento` | 200 `[announcement]`, mais recentes primeiro |
| POST | `/announcements` | `organizacao` (validada) | `{ texto, evento? }` | 201 `announcement`. Cria notificações `aviso` e envia `notification:new` a cada destinatário. 403 se `evento` for de outra organização |

- A organização vem do token. Recebem o aviso os seguidores da organização e, se houver `evento`, quem o marcou com "Vou" ou "Tenho interesse". Quem está nos dois grupos recebe só uma notificação.

## Notificações

| Verbo | Caminho | Papel | Corpo do pedido | Resposta |
|---|---|---|---|---|
| GET | `/notifications` | autenticado | Query opcional: `lida` (`true` ou `false`) | 200 `{ naoLidas, notificacoes: [notification] }`, mais recentes primeiro (máximo 50) |
| PATCH | `/notifications/read-all` | autenticado | — | 200 `{ atualizadas }`, o número de notificações marcadas como lidas |
| PATCH | `/notifications/:id/read` | destinatário | — | 200 `notification` com `lida: true`. 404 se a notificação não for do utilizador |

- Responder 404 (e não 403) a quem pede uma notificação de outra pessoa evita revelar que ela existe.
- Cada notificação já traz `texto` pronto a mostrar, e `referencia` + `modeloReferencia` para o frontend saber para onde levar o utilizador ao tocar nela.

## Exemplos de respostas

Formato exato do que a API vai devolver. Enquanto o backend não estiver pronto, o frontend pode usar estes objetos como dados falsos. Os ids, nomes e emails são inventados. Para encurtar, os exemplos não mostram o `__v`.

**Login** (`POST /auth/login` e `POST /auth/register`):

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.exemplo.exemplo",
  "user": {
    "_id": "6750a1f2c3d4e5f6a7b8c901",
    "nome": "Ana Estudante",
    "email": "ana@exemplo.pt",
    "papel": "estudante",
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-01T10:00:00.000Z"
  }
}
```

**Organização** (`GET /organizations/:id`):

```json
{
  "_id": "6750b2a3c4d5e6f7a8b9c012",
  "nome": "Núcleo de Informática",
  "descricao": "Núcleo dos estudantes de Engenharia Informática.",
  "tipo": "nucleo",
  "estadoValidacao": "validada",
  "dono": "6750a1f2c3d4e5f6a7b8c902",
  "seguidores": 48,
  "aSeguir": true,
  "createdAt": "2026-12-01T11:00:00.000Z",
  "updatedAt": "2026-12-02T09:00:00.000Z"
}
```

**Evento** (cada elemento de `GET /events` e `GET /feed`, e o `event:new`):

```json
{
  "_id": "6751c3b4d5e6f7a8b9c0d123",
  "titulo": "Jantar de Natal",
  "descricao": "Jantar convívio de fim de semestre.",
  "categoria": "festas",
  "inicio": "2026-12-17T19:30:00.000Z",
  "fim": "2026-12-17T23:00:00.000Z",
  "local": "Cantina da ESTG",
  "organizacao": {
    "_id": "6750b2a3c4d5e6f7a8b9c012",
    "nome": "Núcleo de Informática",
    "tipo": "nucleo"
  },
  "estado": "ativo",
  "contagens": { "vou": 12, "interesse": 30 },
  "createdAt": "2026-12-03T15:20:00.000Z",
  "updatedAt": "2026-12-03T15:20:00.000Z"
}
```

`GET /events/:id` devolve o mesmo objeto e acrescenta `"minhaPresenca": "vou"` (ou `"interesse"`, ou `null`). Num evento cancelado, `estado` passa a `"cancelado"` e aparece `"motivoCancelamento"`. Sem `fim`, o campo não aparece.

**Comentário** (`POST /events/:id/comments`, cada elemento de `GET /events/:id/comments`, e o `comment:new`):

```json
{
  "_id": "6752d4c5e6f7a8b9c0d1e234",
  "evento": "6751c3b4d5e6f7a8b9c0d123",
  "autor": {
    "_id": "6750a1f2c3d4e5f6a7b8c901",
    "nome": "Ana Estudante",
    "papel": "estudante"
  },
  "texto": "Há opção vegetariana?",
  "createdAt": "2026-12-04T18:02:00.000Z",
  "updatedAt": "2026-12-04T18:02:00.000Z"
}
```

**Notificação** (cada elemento de `GET /notifications`, e o `notification:new`):

```json
{
  "_id": "6752e5d6f7a8b9c0d1e2f345",
  "destinatario": "6750a1f2c3d4e5f6a7b8c901",
  "tipo": "evento_novo",
  "referencia": "6751c3b4d5e6f7a8b9c0d123",
  "modeloReferencia": "Event",
  "texto": "Núcleo de Informática publicou: Jantar de Natal",
  "lida": false,
  "createdAt": "2026-12-03T15:20:01.000Z",
  "updatedAt": "2026-12-03T15:20:01.000Z"
}
```

## Tempo real (Socket.IO)

Não é REST, mas está ligado às rotas acima.

- **Ligação:** `io({ auth: { token } })`. O servidor valida o JWT no handshake e recusa a ligação se o token for inválido. Por isso, visitantes sem conta não recebem atualizações ao vivo.
- **Sala `user:ID`:** o servidor junta cada socket à sala do seu utilizador assim que liga.
- **Sala `event:ID`:** ao abrir a página de um evento, o cliente emite `event:join` com o id do evento; ao sair, emite `event:leave`.

| Evento (servidor → cliente) | Sala | Origem | Dados |
|---|---|---|---|
| `event:new` | `user:ID` de cada seguidor | `POST /events` | `event`, no formato de `GET /events` |
| `notification:new` | `user:ID` do destinatário | cada notificação criada | `notification` |
| `comment:new` | `event:ID` | `POST /events/:id/comments` | `comment` com `autor` preenchido |

Um evento novo gera `event:new` (o feed acrescenta-o no topo) e também `notification:new` (o contador de notificações sobe). Objetivo: aparecer no feed em menos de 2 segundos.
