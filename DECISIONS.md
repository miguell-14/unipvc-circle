# DECISIONS

Registo das decisões do grupo (o que se decidiu, porquê, quando).

## Deploy (dez 2026)

- **Servidor:** Render (Web Service, plano gratuito), porque aceita WebSockets.
- **Base de dados:** MongoDB Atlas (cluster gratuito).
- **Um só URL:** o Express serve também a pasta `client/`. Sem CORS e um só serviço para gerir.
- **Segredos:** só em variáveis de ambiente; `.env` está no `.gitignore`.

### Plano gratuito do Render: o serviço adormece?

_A preencher depois do primeiro teste._

- Tempo de inatividade até adormecer: ___
- Tempo a acordar (primeiro pedido depois de adormecer): ___ s
- Conclusão: ___ (se demorar muito, abrir o URL uns minutos antes de cada teste e demonstração)

## Layout

- Aplicação web com layout vertical, pensado para telemóvel (360 px), nas duas zonas (estudante e organização). No computador aparece numa coluna central.

## Por decidir

- Frontend: React + Vite (recomendado) ou HTML e JavaScript simples.
- Regras de branches e Pull Requests.
