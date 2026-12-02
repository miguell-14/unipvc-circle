# DECISIONS

Registo das decisões do grupo (o que se decidiu, porquê, quando).

## Repositório (dez 2026)

- O GitHub Classroom foi descontinuado a 28 ago 2026, por isso o repositório foi criado pelo grupo diretamente no GitHub.
- Convenção das mensagens de commit: `feat:` funcionalidade nova, `fix:` correção, `docs:` documentação, `chore:` configuração e dependências. Título com cerca de 70 caracteres no máximo, a dizer o que o commit faz.
- Funcionalidades entram por Pull Request, para o histórico mostrar o contributo de cada elemento (pedido no enunciado).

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

## Layout

- Aplicação web com layout vertical, pensado para telemóvel (360 px), nas duas zonas (estudante e organização). No computador aparece numa coluna central.

## Por decidir

- Frontend: React + Vite (recomendado) ou HTML e JavaScript simples.