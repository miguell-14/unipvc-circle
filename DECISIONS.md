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

### Plano gratuito do Render: o serviço adormece?

_A preencher depois do teste._

- Tempo de inatividade até adormecer: ___
- Tempo a acordar (primeiro pedido depois de adormecer): ___ s
- Conclusão: ___ (se demorar muito, abrir o URL uns minutos antes de cada teste e demonstração)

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

## Revisão do modelo e das rotas (14 dez 2026)

Antes de implementar as rotas, comparámos `docs/api.md` com os cartões das semanas 2 e 3 no Trello e corrigimos o que faltava.

- **O fim do evento passa a obrigatório.** Sem ele não se sabe que eventos estão "a decorrer agora", nem quando saem da agenda.
- **A agenda mostra o que ainda não terminou**, e não o que começa a partir de hoje. Com a regra antiga, uma festa das 23h às 5h desaparecia à meia-noite.
- **Mudar a hora ou o local avisa quem marcou "Vou" ou "Tenho interesse"** (notificação `evento_alterado`, automática). Saber tarde de uma mudança foi o problema mais referido no questionário. Corrigir o título ou a descrição não avisa ninguém, para não encher as pessoas de notificações.
- **Um cancelamento avisa também os seguidores da organização**, e não só quem marcou o evento. Quem está nos dois grupos recebe uma só notificação.
- **Imagem do evento e logótipo da organização**, opcionais, guardados como link `https`. Não guardamos ficheiros no servidor porque o disco do Render é apagado a cada deploy.
- **Listas por páginas** (`temMais` e `limite`). A agenda usa `pagina`; o feed e os comentários usam `antes` (uma data), porque recebem coisas novas em tempo real e as páginas numeradas repetiam elementos.
- **Comentários:** a organização dona do evento também os pode apagar, e a remoção aparece ao vivo (`comment:deleted`).
- **O texto das notificações é cortado aos 300 caracteres.** Antes, um aviso comprido fazia falhar a notificação.
- **Uma organização rejeitada que corrige os dados volta a `pendente`.** Como cada conta só pode ter uma organização, sem isto a rejeição era definitiva.

## Eventos, feed e tempo real (14 dez 2026)

- **Pastas:** cada ficheiro de `routes/` recebe o pedido e responde; `services/` tem o que várias rotas partilham; `realtime.js` é o único ficheiro que mexe no Socket.IO.
- **Um só formato de evento** (`formatEvents`): a agenda, o detalhe, o feed e o `event:new` saem da mesma função, para o frontend usar sempre o mesmo cartão. As contagens da lista toda vêm numa só pesquisa, em vez de uma por evento.
- **Seguir e "Vou" com `upsert`**, protegidos pelo índice único: dez pedidos ao mesmo tempo criam um só registo (verificado no `test:api`).
- **Um evento cancelado ou já terminado fica como está:** não se edita, não se cancela e não aceita "Vou" (409).
- **Publicar não falha por causa das notificações:** quando são criadas, o evento já está gravado. Se derem erro, fica no log. Com um erro 500, a organização tentava outra vez e publicava em duplicado.
- **Cuidado com `io.to([])`:** no Socket.IO, uma lista vazia de salas envia a toda a gente. Sem a verificação em `emitToUsers`, um evento de uma organização sem seguidores aparecia a todos os utilizadores ligados.
- **Horas nas notificações em `Europe/Lisbon`:** o servidor do Render trabalha em UTC.
- **O chat de teste saiu.** A ligação Socket.IO passou a exigir sessão iniciada.
- **`npm run test:api` usa uma base à parte** (`unipvc-circle-teste`) e apaga-a no fim. A base do `.env` é a do site público, e um evento de teste ficava lá visível para sempre, porque não há `DELETE`.
- **Seed com organizações inventadas e datas relativas:** há sempre eventos passados, a decorrer e futuros, seja qual for o dia em que se corre.

## Comentários (14 dez 2026)

- **Uma sala por evento** (`event:ID`): só recebe os comentários quem tem a página desse evento aberta. Quem lá está sem sessão iniciada lê os comentários, mas não os recebe ao vivo, porque a ligação Socket.IO exige sessão.
- **A lista pede-se outra vez ao entrar na sala.** O Socket.IO só entrega o que é enviado depois de entrar. Sem este segundo pedido, perdia-se um comentário que chegasse entre o primeiro pedido e a entrada, ou enquanto o telemóvel esteve sem rede.
- **Os ids que chegam pelo socket são verificados.** As rotas têm o `errorHandler`, mas um erro dentro de um `socket.on` para o servidor inteiro. Confirmámos num teste: sem a verificação, um `event:join` com um objeto em vez de texto deitava o servidor abaixo.
- **Qualquer conta pode comentar,** incluindo a da organização. Quando é a organização do evento a responder, aparece o nome dela e a etiqueta "Organização", para se distinguir a resposta oficial.
- **Apagam o autor, a organização do evento e o admin.** É a moderação possível sem criar um sistema de denúncias. Não há edição: apaga-se e escreve-se outra vez.
- **Nos eventos cancelados e terminados continua a poder comentar-se,** porque é aí que se pergunta pela nova data.
- **Disposição:** no topo da página, a barra de baixo tem o "Vou"; ao descer para os comentários, a caixa de texto toma o lugar dela. Assim os dois botões estão sempre onde o polegar chega.

## Layout

- Aplicação web com layout vertical, pensado para telemóvel (360 px), nas duas zonas (estudante e organização). No computador aparece numa coluna central.

## Frontend (2 dez 2026)

- **Decisão:** React + Vite, na pasta `client/`.
- **Porquê:**
  - A app tem vários ecrãs que repetem as mesmas peças. O cartão de evento, por exemplo, aparece no feed, na agenda e na página da organização. Com componentes, cada peça escreve-se uma vez.
  - Nas atualizações em tempo real (`event:new`, `comment:new`, `notification:new`), basta alterar o estado e o React atualiza o ecrã, sem mexer no DOM à mão.
  - O Vite cria o projeto React com um comando e recarrega o browser ao gravar.
- **Alternativa posta de parte:** HTML e JavaScript simples. Não precisava de build, mas cada ecrã e cada atualização em tempo real teriam de ser montados à mão no DOM.
- **O que mudou com o projeto Vite** (cartão "Frontend: base"):
  - **Produção:** continua a haver um só URL. O Render faz o build do `client/` e o Express serve a pasta `client/dist`. O build command passou a ser `cd client && npm install && npm run build && cd ../server && npm install`.
  - **Recarregar páginas:** o Express devolve o `index.html` em todos os caminhos que não sejam `/api` (por exemplo `/evento/123`). Sem isso, recarregar uma página do React dá 404.
  - **Desenvolvimento:** o Vite corre na porta 5173, com um proxy de `/api` e `/socket.io` para o Express (porta 3000). O browser fala só com um endereço, por isso continua a não ser preciso CORS.

### Como está feito (14 dez 2026)

- **Poucas bibliotecas:** além do React, só o `react-router` (endereços), o `socket.io-client` e o `lucide-react` (ícones). Os dados, os formulários e o estilo são código nosso, curto, para os três o conseguirmos explicar.
- **CSS simples com variáveis.** As cores da paleta "Atlântico" e as medidas estão em `tokens.css`. Não há texto branco sobre o laranja, porque não se lê bem (contraste de 2,45, quando o mínimo é 4,5).
- **Token no `localStorage`:** a sessão mantém-se ao fechar o browser e o código é simples. O risco é um script malicioso na página conseguir lê-lo. Reduzimo-lo porque o React trata como texto tudo o que os utilizadores escrevem, e não usamos `dangerouslySetInnerHTML`.
- **O frontend esconde, a API protege.** Os endereços só para organizações ou admin mandam os outros para o início, mas isso é só conforto: quem recusa é a API, com 401 ou 403.
- **As mensagens de erro vêm da API,** campo a campo. Assim as regras existem num só sítio (os modelos) e o frontend não as repete.
- **`useLoad` guarda em memória a última resposta de cada pedido.** Ao voltar atrás, a lista aparece logo e na mesma posição, e atualiza-se a seguir. Limpa-se ao entrar e ao sair, para ninguém ver dados da conta anterior.
- **Depois de uma falha de rede, o feed pede os eventos outra vez,** porque o Socket.IO não reenvia o que se perdeu.
- **Agenda:**
  - Os filtros ficam no endereço, para se manterem ao voltar atrás e se poder partilhar a lista filtrada.
  - Escolher um dia mostra o que começa nesse dia e os eventos de vários dias. Uma festa que começou na véspera e acaba de madrugada conta só para a véspera.
  - "A decorrer agora" depende do relógio do telemóvel e atualiza-se a cada 30 segundos, sem novos pedidos.
- **Avisos no topo do ecrã.** Começaram em baixo, mas tapavam os botões "Vou" e "Guardar", que é onde o polegar chega.
- **O admin vê o nome e o email de quem pede a validação.** Sem isso, não tinha como saber se o pedido é mesmo do núcleo. Mais ninguém recebe esses dados.
- **Imagens por link:** para já, a organização cola o endereço de uma imagem. Escolher uma fotografia do telemóvel exige um serviço externo para a guardar e ficou por decidir.

## Autenticação (2 dez 2026)

- **bcryptjs em vez de bcrypt:** é o mesmo algoritmo e o mesmo formato de hash (`$2b$`), mas escrito só em JavaScript. O `bcrypt` precisa de compilar código nativo, o que pode falhar no Render ou no computador de algum elemento. O bcryptjs é um pouco mais lento, o que não se nota com o nosso número de utilizadores. Custo 10.
- **Palavra-passe com 8 caracteres a 72 bytes:** o bcrypt ignora o que vem depois dos 72 bytes (confirmámos num teste), por isso recusamos palavras-passe mais compridas em vez de as cortar sem avisar.
- **JWT com `{ id, papel }`, válido 7 dias, algoritmo HS256.** O `JWT_SECRET` tem de ter pelo menos 32 caracteres e o servidor não arranca sem ele. O segredo local e o do Render são diferentes.
- **O papel vem do token, sem consultar a base de dados em cada pedido.** Consequência aceite: se o admin mudar o papel de alguém, a mudança só conta no login seguinte (no máximo 7 dias).
- **Login seguro:**
  - O email e a palavra-passe têm de ser texto; isto impede a injeção NoSQL com `{ "$ne": null }`.
  - Email inexistente e palavra-passe errada dão a mesma mensagem, para não revelar que emails estão registados.
- **Erros num só sítio** (`server/src/middleware/errors.js`): validações do Mongoose dão 400 com `detalhes`, email repetido dá 409, e o resto dá 500 sem detalhes internos. O formato é o de `docs/api.md`.
- **`asyncHandler`:** o Express 4 não apanha erros de rotas `async`. Envolvemos cada rota numa função que passa o erro ao tratamento central.
- **`GET /users/me` em vez de `GET /auth/me`:** o cartão do Trello dizia `/auth/me`, mas seguimos o `docs/api.md`, onde todas as rotas do próprio utilizador ficam em `/users/me`.
- **Seed:**
  - As credenciais vêm só do `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD`).
  - As contas de demonstração usam o domínio `.test`, que está reservado e nunca pertence a ninguém.
  - Pode correr-se várias vezes, porque atualiza as contas em vez de as duplicar.
- **Testes:** `npm run test:auth [url]` verifica o "PRONTO QUANDO" do cartão (401, 403, registo e login) em local ou no URL público.
