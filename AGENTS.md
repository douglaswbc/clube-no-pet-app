# Orientações para agentes

## Estrutura

- `src/app/page.tsx` renderiza `src/components/landing/LandingPage.tsx`; a área logada fica em `/app` (`ClubeNoPetApp.tsx`) e o painel em `/admin`.
- `src/app/api/` contém as rotas de sessão, pets, lembretes, checklist, favoritos, Web Push, cron, localizações/avistamentos do QR Code e administração.
- `src/components/tabs/` contém as telas de RG Pet, Saúde, Passeio, Petiscos e a aba **Localizações**. Os tipos compartilhados ficam em `src/types/app.ts` e os conteúdos estáticos em `src/data/`.
- `src/components/ConfirmDialog.tsx` é o diálogo padrão de confirmação. Use `confirmAction({...})` em vez de `window.confirm`/`alert`; `src/components/AppToasts.tsx` é montado no layout raiz e exibe os avisos de `src/lib/toast.ts`.
- `src/lib/` centraliza o Prisma Client, a sessão, as notificações e os dados de localização (`pet-sighting.ts`, `sighting-notifications.ts`). O esquema do banco fica em `prisma/schema.prisma`, a configuração do Prisma em `prisma.config.ts` e o cliente gerado (não versionado) em `src/generated/prisma`.
- Regras de domínio testáveis ficam em `src/lib` (por exemplo `tag-activation.ts`, `benefit-redemption.ts`, `session-token.ts`, `prune-data.ts`). As rotas em `src/app/api` devem permanecer finas: sessão, validação e chamada da regra.
- `src/lib/test-support/test-database.ts` cria o banco temporário dos testes de integração. `scripts/e2e-smoke.ts` é o teste end-to-end por HTTP.
- A documentação técnica fica em `docs/` (arquitetura, modelo de dados, API, segurança/LGPD, privacidade, tags, parceiros, implantação, backup/restauração, testes, changelog e controle de implementação).
- `public/` contém o manifesto, o service worker e as imagens da aplicação.

## Alterações

- Mantenha os textos da interface e a documentação do projeto em português do Brasil.
- Use os tipos e componentes existentes. Ao mudar o formato dos dados de uma API, confira também os componentes que a consomem.
- Nas rotas com dados pessoais, use a sessão do servidor e confira se o registro pertence ao usuário autenticado antes de ler ou alterar dados.
- Documente novas variáveis no `.env.example` e no README. Use o prefixo `NEXT_PUBLIC_` apenas para valores que podem ser enviados ao navegador. Preserve os segredos e o banco local fora do controle de versão.
- Configurações operacionais editáveis devem morar em `LegalSettings` e ser expostas em **Admin → Documentos legais e oferta → Configurações do sistema**, com a variável de ambiente como fallback. Nunca grave segredos (`JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PASSWORD`, `CRON_SECRET`) no banco. Evite `NEXT_PUBLIC_*` para valores que precisam mudar sem rebuild: leia no servidor e passe por prop/API.
- Para alterações em notificações, confira a aba Saúde, a aba Localizações, a rota de cron e o service worker. Preserve o fuso `America/Sao_Paulo` no cálculo dos lembretes e nunca exponha coordenadas na página pública.
- Ao mexer na página pública `/encontrado/[token]`, mantenha a geolocalização apenas após ação explícita, os estados de erro previstos e o bloqueio de crawlers/prefetch. Preserve os QR Codes e links NFC já emitidos.
- Ao mudar o esquema Prisma, atualize `docs/DATA-MODEL.md`; ao criar ou mudar rotas, atualize `docs/API.md`. Mudanças de domínio, PWA ou push devem considerar `docs/MIGRACAO-DE-DOMINIO.md`.
- Testes nunca devem apontar para `prisma/dev.db`: use `src/lib/test-support/test-database.ts` (banco temporário) ou o E2E, que sobe banco e porta próprios.
- Não duplique documentação existente: atualize o documento da área (`ADMIN.md`, `SEGURANCA-E-LGPD.md`, `BILLING.md`, etc.) em vez de criar outro com o mesmo conteúdo.

## Verificação

- Instale dependências com `npm ci` para usar as versões do `package-lock.json`.
- Ao alterar o esquema Prisma, sincronize um banco de desenvolvimento com `npm run db:push` ou rode `npm run db:generate` quando só precisar atualizar o cliente. Antes de aplicar uma alteração de esquema a um banco com dados importantes, faça backup.
- Rode `npx tsc --noEmit` para verificar os tipos, `npm test` para os testes unitários e de integração e `npm run build` para validar a compilação de produção quando a alteração afetar o aplicativo. Depois do build, `npm run test:e2e` exercita os fluxos críticos por HTTP em banco temporário. Para mudanças em fluxos da interface ou nas APIs, exercite o fluxo afetado com `npm run dev`.
- Ao criar um teste, inclua o arquivo explicitamente no script `npm test` (o Node não expande glob no Windows).
- Ao alterar as configurações do banco, confirme o fallback das variáveis e teste a leitura em uma página pública (metadados, sitemap e push) sem rebuild.

## Deploy, migração e operação na VPS

- **Nunca edite código, `.env` nem o banco diretamente em `/srv/clube-no-pet/app` em produção.** Trabalhe em clone da branch `feature/clube-no-pet-v2`, rode `npm ci`, `npm run db:generate`, `npx tsc --noEmit`, `npm test` e `npm run build`, faça commit/push e só então promova o commit pinado.
- **Sequência de deploy:** staging isolado em `/srv/clube-no-pet/staging-<curto>` com `.env` próprio (valores `NEXT_PUBLIC_*` de produção, banco sintético ou cópia isolada) → teste + build + smoke em porta loopback livre → script host-local com `flock`, backup consistente do SQLite (`sqlite3.Connection.backup()` + `PRAGMA integrity_check`/`foreign_key_check`), tar de `uploads`, contagens de todas as tabelas antes/depois, `trap` de rollback e checagem de que o upstream não avançou antes da promoção. Mantenha o release anterior em `/srv/clube-no-pet/releases/<sha>` e os backups em `/var/backups/clube-no-pet/`.
- **Migrações:** aplique primeiro os arquivos versionados com `npm run db:migrate -- <id>` (idempotente, registra em `SchemaMigration`), respeitando dependências entre migrações — `20261212_tags_products` antes de `20261212_phase6_partners_benefits`. Use `npx prisma db push --accept-data-loss` somente quando o release remove colunas deliberadamente e após conferir quais dados serão descartados; `db:push` **não cria nem preserva** índices customizados declarados só em SQL de migração (ex.: `BillingSubscription_pendingPlanId_idx` de `20261224_plan_changes` — recriá-lo depois do `db:push`).
- **Serviço em produção:** `clube-no-pet.service` roda como usuário `clube` em `127.0.0.1:3105` atrás do Caddy (`clubenopet.douglascuimar.com.br`), com `ReadWritePaths=/var/lib/clube-no-pet /srv/clube-no-pet/app/.next`. Banco persistente em `/var/lib/clube-no-pet/clube.db`, anexos em `/var/lib/clube-no-pet/uploads`, segredos em `/srv/clube-no-pet/app/.env` (`root:clube`, `0640`, nunca versionar). Node em `/opt/nodejs/current`.
- **Agendamentos (systemd timers no VPS):** `clube-no-pet-backup.timer` executa `npm run db:backup` diariamente (usa `BACKUP_DIR`, `BACKUP_RETENTION_DAYS` e `BACKUP_INCLUDE_UPLOADS`); `clube-no-pet-reminders.timer` chama `GET /api/cron/check-reminders` com `Authorization: Bearer $CRON_SECRET`. Se `reminders.stale` aparecer verdadeiro em `/api/health`, o agendador de lembretes não está rodando.
- **Comercial e catálogo:** o provedor de `PlanPrice` para planos pagos é `mercadopago` (nunca `hotmart`). Os três planos (`essencial`, `protecao-plus`, `familia-pet`) e suas permissões em `PlanFeature` são a fonte de verdade do que é gratuito ou pago; a landing e os textos de oferta precisam refletir exatamente esse catálogo e `src/lib/features.ts` — não anuncie recurso inexistente nem como gratuito algo que é gate pago. O plano anual é o destaque recomendado; a venda da tag QR física é operada fora deste banco.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
