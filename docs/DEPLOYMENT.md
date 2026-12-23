# Implantação

Guia operacional para publicar o Clube Nó Pet 2.0. Mantém a estratégia atual: uma VPS Linux com Node.js, SQLite, Caddy e systemd. **Nenhum deploy de produção deve ser executado sem autorização explícita.**

## Requisitos

- Node.js 22+ e npm.
- SQLite (biblioteca do sistema para utilitários; o app usa `better-sqlite3`).
- Caddy ou outro proxy reverso com HTTPS.
- systemd (ou supervisor equivalente).
- Acesso a um domínio e DNS.
- Espaço em disco para banco, anexos e backups.

## Dependências e build

```bash
npm ci
npm run db:generate
npm run build
```

`npm run build` também baixa fontes do Google Fonts. Em produção, use `npm ci` (respeitando o lockfile).

## Variáveis de ambiente

Base completa em [.env.example](../.env.example) e na tabela do [README](../README.md). Resumo:

| Grupo | Variáveis |
| --- | --- |
| Essenciais | `DATABASE_URL`, `JWT_SECRET` (32+ caracteres), `NEXT_PUBLIC_SITE_URL` |
| Administração | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (fallback legado), `ADMIN_SESSION_SECRET` |
| Cobrança | `SUBSCRIPTION_RENEWAL_URL`; credenciais do Mercado Pago em **Admin → Integrações** |
| E-mail | Credenciais do Resend em **Admin → Integrações** |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| WhatsApp (opcional) | Credenciais em **Admin → Integrações**; `WHATSAPP_API_URL` apenas em homologação |
| Uploads | `VACCINATION_UPLOAD_DIR` |
| Backups | `BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, `BACKUP_INCLUDE_UPLOADS` |
| Cron | `CRON_SECRET` |

Credenciais de **Mercado Pago** e **WhatsApp Business** são definidas em **Admin → Integrações** e ficam cifradas no banco. A chave pública e o assunto de **Web Push** também são editados em **Admin → Integrações → Web Push** (a chave privada segue apenas no ambiente). Parâmetros operacionais (URL pública, oferta, retenção, orçamento de WhatsApp) podem ser definidos em **Admin → Documentos legais e oferta → Configurações do sistema**; o ambiente é fallback. Segredos nunca vão para `NEXT_PUBLIC_*`; as credenciais de integração são a exceção e só existem cifradas em `IntegrationCredential`.

## Banco e persistência

- `DATABASE_URL="file:./prisma/dev.db"` em desenvolvimento; em produção use caminho absoluto em volume persistente.
- Aplique migrações com `npm run db:migrate -- <id>` (faz backup, valida integridade e contagens) ou `npm run db:push` apenas em desenvolvimento.
- Nunca aponte anexos, banco ou backups para dentro do diretório que é substituído no deploy.
- Permissões: banco e backups restritos ao usuário do serviço; anexos `0700/0600`.

## Inicialização

1. Pare o serviço antes de substituir código/build.
2. Atualize arquivos e rode `npm ci` e `npm run build`.
3. Inicie com `npm run start` (ou `next start -p <porta>`); em produção, via systemd:

```ini
[Unit]
Description=Clube No Pet
After=network.target

[Service]
Type=simple
User=clube
WorkingDirectory=/srv/clube-no-pet/app
EnvironmentFile=/srv/clube-no-pet/app/.env
ExecStart=/usr/bin/npm run start
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

## Reverse proxy e HTTPS

Caddy (exemplo):

```caddy
clube.seudominio.com.br {
  encode gzip
  reverse_proxy 127.0.0.1:3000
}
```

O Caddy provisiona e renova o certificado. HTTP é redirecionado para HTTPS. O app já envia HSTS, CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`. Sem HTTPS, push, cookies `Secure` e geolocalização não funcionam.

## Cron

Três rotinas autenticadas por `CRON_SECRET` (`Authorization: Bearer` ou `x-cron-secret`):

- `/api/cron/check-reminders` — lembretes de saúde.
- `/api/cron/retention` — lembretes de retenção (máx. 1 por conta/mês).
- `/api/cron/prune` — expurgo de dados vencidos.

Exemplo (todos os dias às 9h20, 9h30 e 9h40):

```cron
20 9 * * * /usr/bin/node --env-file=/srv/clube-no-pet/app/.env --input-type=module -e "const r = await fetch('http://127.0.0.1:3000/api/cron/check-reminders', {headers:{Authorization:'Bearer '+process.env.CRON_SECRET}, signal:AbortSignal.timeout(60000)}); if (!r.ok) throw new Error('HTTP '+r.status)"
30 9 * * * /usr/bin/node --env-file=/srv/clube-no-pet/app/.env --input-type=module -e "const r = await fetch('http://127.0.0.1:3000/api/cron/retention', {headers:{Authorization:'Bearer '+process.env.CRON_SECRET}, signal:AbortSignal.timeout(60000)}); if (!r.ok) throw new Error('HTTP '+r.status)"
40 9 * * * /usr/bin/node --env-file=/srv/clube-no-pet/app/.env --input-type=module -e "const r = await fetch('http://127.0.0.1:3000/api/cron/prune', {headers:{Authorization:'Bearer '+process.env.CRON_SECRET}, signal:AbortSignal.timeout(60000)}); if (!r.ok) throw new Error('HTTP '+r.status)"
```

O segredo não é aceito na URL. As execuções de lembretes ficam registradas em `ReminderRun`.

## Webhooks

Configure `POST https://<domínio>/api/webhooks/mercadopago` no painel do Mercado Pago com o secret de Webhooks cadastrado em **Admin → Integrações**. Não redirecione webhooks de forma indiscriminada. O endpoint valida a assinatura e é idempotente. Ao trocar de domínio, atualize a URL no provedor (ver [MIGRACAO-DE-DOMINIO.md](MIGRACAO-DE-DOMINIO.md)).

## Notificações e e-mails

- Verifique o domínio no Resend (SPF, DKIM, DMARC) e informe a API Key e o remetente em **Admin → Integrações**.
- Gere VAPID com `npx web-push generate-vapid-keys`; a chave privada fica no ambiente.
- WhatsApp exige API oficial, template aprovado e o canal habilitado em **Admin → Integrações**. Sem isso, o canal fica registrado como preferência e bloqueado.
- Teste o envio no painel antes de habilitar campanhas.

## Backups

```cron
30 2 * * * cd /srv/clube-no-pet/app && /usr/bin/npm run db:backup >> "$HOME/clube-backup.log" 2>&1
```

Copie os backups para fora da VPS. Procedimento completo em [BACKUP-RESTORE.md](BACKUP-RESTORE.md).

## Monitoramento

- `/api/health` (banco e última execução de lembretes).
- **Admin → Monitoramento e backups**: execuções, inventário e espaço em disco.
- Logs do systemd: `journalctl -u clube-no-pet -f`.
- Alertas de falha vão para o e-mail configurado no painel (fallback `ALERT_EMAIL`/`ADMIN_EMAIL`).

## Migrações

1. Faça backup (`npm run db:backup`) e pare serviço e crons que escrevem.
2. Ensaie a migração em cópia isolada.
3. Execute `npm run db:migrate -- <id>`.
4. Rode `npm run build`, suba o serviço e valide.
5. Se falhar, restaure a cópia pré-migração gerada pelo executor.

## Rollback

1. Pare o serviço.
2. Reverta o código para a versão anterior.
3. Restaure banco e anexos somente se a migração ou os dados mudaram de forma incompatível (com autorização).
4. Reinicie e valide página inicial, login, QR/NFC, uploads e push.
5. Reconcile webhooks recebidos durante a janela.

## Checklist antes de publicar

- [ ] Autorização explícita.
- [ ] Backup validado e cópia externa.
- [ ] Migrações ensaiadas.
- [ ] `npm test`, `npm run test:e2e` e `npm run build` aprovados.
- [ ] Variáveis e segredos revisados.
- [ ] Domínio, HTTPS e `siteUrl` conferidos.
- [ ] Webhook e e-mail atualizados.
- [ ] Cron agendado.
- [ ] Plano de rollback definido.
