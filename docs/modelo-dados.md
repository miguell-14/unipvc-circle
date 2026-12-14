# Modelo de dados

Oito coleções no MongoDB (base `unipvc-circle`), definidas com Mongoose em `server/src/models/`. As rotas que as usam estão em [api.md](api.md).

## Diagrama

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
    Event |o..o{ Notification : "referida por"
    Announcement |o..o{ Notification : "referido por"
    Organization |o..o{ Notification : "referida por"

    User {
        ObjectId _id PK
        string nome
        string email UK
        string passwordHash "hash bcrypt, nunca devolvido"
        string papel "estudante, organizacao ou admin"
    }
    Organization {
        ObjectId _id PK
        string nome UK
        string descricao
        string tipo "nucleo ou associacao"
        string logotipo "link https, opcional"
        string estadoValidacao "pendente, validada ou rejeitada"
        ObjectId dono FK "User, único"
    }
    Event {
        ObjectId _id PK
        string titulo
        string descricao
        string categoria "festas, desporto, cultura ou academico"
        date inicio
        date fim "depois do início"
        string local
        string imagem "link https, opcional"
        ObjectId organizacao FK
        string estado "ativo ou cancelado"
        string motivoCancelamento "obrigatório se cancelado"
    }
    Follow {
        ObjectId _id PK
        ObjectId utilizador FK "par único com organizacao"
        ObjectId organizacao FK
    }
    Attendance {
        ObjectId _id PK
        ObjectId utilizador FK "par único com evento"
        ObjectId evento FK
        string tipo "vou ou interesse"
    }
    Comment {
        ObjectId _id PK
        ObjectId evento FK
        ObjectId autor FK
        string texto "1 a 500 caracteres"
        date createdAt "data do comentário"
    }
    Announcement {
        ObjectId _id PK
        ObjectId organizacao FK
        ObjectId evento FK "opcional"
        string texto
        date createdAt "data do aviso"
    }
    Notification {
        ObjectId _id PK
        ObjectId destinatario FK
        string tipo
        ObjectId referencia FK "Event, Announcement ou Organization"
        string modeloReferencia "nome do modelo referido"
        string texto "pronto a mostrar, até 300 caracteres"
        boolean lida
        date createdAt
    }
```

Linhas contínuas: referências fixas. Linhas tracejadas: a referência de Notification, que aponta para um de três modelos (ver abaixo).

Todos os modelos têm `createdAt` e `updatedAt`, preenchidos pelo Mongoose (`timestamps: true`). No diagrama só aparecem onde são a "data" do modelo planeado.

## Como ler as relações

- **User → Organization (1 para 0 ou 1):** uma conta com papel `organizacao` gere no máximo uma organização (índice único em `dono`).
- **Follow e Attendance** são tabelas de ligação de relações muitos-para-muitos: um estudante segue muitas organizações e uma organização tem muitos seguidores; um estudante marca muitos eventos e um evento é marcado por muitos estudantes. Attendance guarda ainda o `tipo` (`vou` ou `interesse`).
- **Announcement → Event (0 ou 1):** um aviso pode ser geral da organização ou dizer respeito a um evento dela.
- **Notification → Event, Announcement ou Organization:** a notificação aponta para um destes, conforme o tipo (`evento_novo`, `evento_alterado` e `evento_cancelado` apontam para o evento, `aviso` para o aviso, `organizacao_validada` e `organizacao_rejeitada` para a organização). O campo `modeloReferencia` diz qual é o modelo, e o `refPath` do Mongoose usa-o para que o `populate('referencia')` funcione.

## Porque é que usamos coleções separadas

Em MongoDB podíamos guardar listas dentro de outros documentos (por exemplo, os comentários dentro do evento ou as organizações seguidas dentro do utilizador). Não o fazemos porque:

- essas listas crescem sem limite, e um documento do MongoDB tem no máximo 16 MB;
- é preciso pesquisar nos dois sentidos ("que organizações sigo?" e "quem segue esta organização?", para enviar `event:new`), e com coleções próprias cada sentido tem o seu índice;
- o índice único em (utilizador, organização) ou (utilizador, evento) garante, na própria base de dados, que não há registos repetidos, mesmo com dois pedidos ao mesmo tempo;
- um comentário novo é um `insert` simples, sem reescrever o documento do evento.

As contagens ("12 vão", "30 seguidores") não são guardadas: calculam-se a partir de Attendance e Follow. Assim não há contadores que fiquem dessincronizados.

## Índices

| Modelo | Índice | Para quê |
|---|---|---|
| User | `email` único | login e não haver contas repetidas |
| Organization | `nome` único | não haver duas organizações com o mesmo nome |
| Organization | `dono` único | uma organização por conta; "a minha organização" |
| Event | `inicio` | agenda por data |
| Event | `organizacao` + `inicio` | eventos de uma organização e feed |
| Follow | `utilizador` + `organizacao` **único** | não seguir duas vezes; "que organizações sigo?" |
| Follow | `organizacao` | "quem segue esta organização?" e contar seguidores |
| Attendance | `utilizador` + `evento` **único** | um só estado por estudante e evento; "a minha agenda" |
| Attendance | `evento` + `tipo` | contar "vou" e "interesse" de um evento |
| Comment | `evento` + `createdAt` | comentários de um evento por ordem |
| Announcement | `organizacao` + `createdAt` | avisos de uma organização |
| Announcement | `evento` + `createdAt` | avisos de um evento |
| Notification | `destinatario` + `createdAt` | notificações de um utilizador e contar não lidas |

Um índice composto só ajuda as pesquisas que começam pelo primeiro campo. É por isso que Follow tem um segundo índice só com `organizacao`.

O Mongoose cria estes índices sozinho quando o servidor liga à base (opção `autoIndex`, ativa por omissão).

## Valores fixos (enums)

Guardados sem acentos e em minúsculas. O frontend trata dos rótulos ("Académico", "Núcleo"...).

| Campo | Valores |
|---|---|
| `User.papel` | `estudante`, `organizacao`, `admin` |
| `Organization.tipo` | `nucleo`, `associacao` |
| `Organization.estadoValidacao` | `pendente`, `validada`, `rejeitada` |
| `Event.categoria` | `festas`, `desporto`, `cultura`, `academico` |
| `Event.estado` | `ativo`, `cancelado` |
| `Attendance.tipo` | `vou`, `interesse` |
| `Notification.tipo` | `evento_novo`, `evento_alterado`, `evento_cancelado`, `aviso`, `organizacao_validada`, `organizacao_rejeitada` |
