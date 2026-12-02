# DECISIONS

Registo das decisões do grupo (o que se decidiu, porquê, quando).

## Repositório (dez 2026)

- O GitHub Classroom foi descontinuado a 28 ago 2026, por isso o repositório foi criado pelo grupo diretamente no GitHub.
- Convenção das mensagens de commit: `feat:` funcionalidade nova, `fix:` correção, `docs:` documentação, `chore:` configuração e dependências. Título com cerca de 70 caracteres no máximo, a dizer o que o commit faz.
- Uma branch por funcionalidade, criada a partir da `main`: `feature/...` para funcionalidades (por exemplo `feature/login`) e `fix/...` para correções.
- Cada branch entra na `main` por Pull Request, com uma descrição do que muda, para o histórico mostrar o contributo de cada elemento (pedido no enunciado).

## Deploy (2 dez 2026)

- **Servidor:** Render (Web Service, plano gratuito, região Frankfurt), porque aceita WebSockets.
- **Base de dados:** MongoDB Atlas (cluster gratuito M0).
- **Um só URL:** o Express serve também a pasta `client/`. Sem CORS e um só serviço para gerir.
- **Segredos:** só em variáveis de ambiente; o `.env` está no `.gitignore`. A connection string nunca vai para o repositório.
- **Acesso ao Atlas:** Network Access com `0.0.0.0/0`, porque o Render não tem IP fixo. A segurança fica na palavra-passe do utilizador da base de dados.

### DNS forçado na ligação ao Atlas

- **Problema:** no Mac de um elemento do grupo, o servidor falhava com `querySrv EBADRESP _mongodb._tcp.cluster0...`. O `dig` resolvia o registo SRV, mas o Node, com o DNS por defeito, recebia uma resposta inválida.
- **Diagnóstico:** com `dns.setServers(['1.1.1.1', '8.8.8.8'])` o Node resolvia o SRV e a ligação funcionava.
- **Decisão:** forçar `1.1.1.1` e `8.8.8.8` no início de `server/src/index.js`. Funciona em local e no Render, e evita que cada elemento tenha de mexer no DNS do seu computador.

### Plano gratuito do Render: o serviço adormece? (testado a 2 dez 2026)

- **Tempo até adormecer:** 15 minutos sem tráfego, segundo a documentação do Render. Contam os pedidos HTTP e as mensagens em WebSockets abertos. Um socket aberto mas parado não mantém o serviço acordado.
- **Tempo a acordar:** 17,5 s no primeiro pedido, medido a 2 dez; o pedido seguinte demorou 0,3 s. A documentação fala em cerca de um minuto, por isso pode demorar mais.
- **WebSockets:** funcionam no Render. Com o Socket.IO obrigado a usar só WebSocket, a mensagem chegou ao segundo cliente em 70 a 145 ms.
- **Deploy automático:** cada merge na `main` faz deploy e reinicia o servidor. O PR #1 entrou às 10h34 e o servidor reiniciou às 10h35.
- **Conclusão:** abrir o URL uns 2 minutos antes de cada teste com utilizadores e antes da apresentação. O `uptime` do `/health` mostra se o servidor acabou de arrancar.
- **Outros limites do plano gratuito:**
  - 750 horas por mês, que chegam para um serviço sempre ligado.
  - O disco apaga-se a cada deploy e quando o serviço adormece, por isso nenhum ficheiro (por exemplo, imagens de eventos) pode ficar guardado no servidor.
  - O servidor pode reiniciar a qualquer momento (e reinicia a cada deploy). O cliente Socket.IO tem de voltar a entrar nas salas quando religa.

## Modelo de dados e rotas (2 dez 2026)

Detalhes em `docs/modelo-dados.md` e `docs/api.md`.

- **Nomes:** os modelos e os caminhos da API estão em inglês (`Event`, `/events`); os campos estão em português sem acentos (`titulo`, `inicio`, `organizacao`), como no modelo planeado. As datas de criação e alteração ficam com os nomes do Mongoose (`createdAt`, `updatedAt`).
- **Enums sem acentos e em minúsculas** (`academico`, `nucleo`): evitam erros de comparação por causa de acentos ou maiúsculas. Os rótulos com acentos ficam no frontend.
- **Coleções separadas para Follow, Attendance e Comment**, em vez de listas dentro do User ou do Event: essas listas cresceriam sem limite, precisamos de pesquisar nos dois sentidos, e o índice único impede duplicados na própria base de dados.
- **Contagens calculadas, não guardadas** (quantos "vou", quantos seguidores): evita contadores dessincronizados. Com a escala do projeto, contar é rápido.
- **Uma organização por conta** (índice único em `Organization.dono`): as rotas descobrem a organização a partir do token e o ecrã da organização fica mais simples.
- **Eventos cancelados não se apagam:** ficam com `estado: "cancelado"` e o motivo (obrigatório), para quem os marcou perceber o que aconteceu.
- **Notification com `texto` pronto a mostrar** (acrescentado ao modelo planeado) e referência a Event, Announcement ou Organization (`refPath`): a lista de notificações e o evento `notification:new` não precisam de ir buscar mais dados.
- **`passwordHash` protegido duas vezes:** `select: false` (as consultas não o devolvem) e `toJSON` (o `res.json` remove-o).
- **Índices criados pelo Mongoose** ao ligar à base (`autoIndex`). Num projeto maior desligava-se em produção; aqui as coleções são pequenas.
- **Seguir e "Vou"/"Tenho interesse" com `PUT`/`DELETE`**, que são idempotentes: repetir o pedido não muda nada.
- **Cancelar é uma ação própria** (`POST /events/:id/cancel`) e não um `PATCH` ao estado, porque tem regras próprias (motivo, notificações, não se anula).
- **Feed ordenado por publicação** (`createdAt`), para um `event:new` em tempo real entrar no topo. A agenda por data é `GET /events`.

## Layout

- Aplicação web com layout vertical, pensado para telemóvel (360 px), nas duas zonas (estudante e organização). No computador aparece numa coluna central.

## Frontend (2 dez 2026)

- **Decisão:** React + Vite, na pasta `client/`.
- **Porquê:**
  - A app tem vários ecrãs que repetem as mesmas peças. O cartão de evento, por exemplo, aparece no feed, na agenda e na página da organização. Com componentes, cada peça escreve-se uma vez.
  - Nas atualizações em tempo real (`event:new`, `comment:new`, `notification:new`), basta alterar o estado e o React atualiza o ecrã, sem mexer no DOM à mão.
  - O Vite cria o projeto React com um comando e recarrega o browser ao gravar.
- **Alternativa posta de parte:** HTML e JavaScript simples. Não precisava de build, mas cada ecrã e cada atualização em tempo real teriam de ser montados à mão no DOM.
- **O que muda quando se criar o projeto Vite** (cartão "Frontend: base", semana 2):
  - **Produção:** continua a haver um só URL. O Render faz o build do `client/` e o Express serve a pasta `client/dist`. O build command passa a ser `cd client && npm install && npm run build && cd ../server && npm install`.
  - **Recarregar páginas:** o Express tem de devolver o `index.html` em todos os caminhos que não sejam `/api` (por exemplo `/evento/123`). Sem isso, recarregar uma página do React dá 404.
  - **Desenvolvimento:** o Vite corre na porta 5173, com um proxy de `/api` e `/socket.io` para o Express (porta 3000). O browser fala só com um endereço, por isso continua a não ser preciso CORS.
  - Até lá, o `client/` mantém a página de teste de ligação.
