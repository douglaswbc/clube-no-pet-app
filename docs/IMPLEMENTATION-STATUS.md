# Controle de implementação — Clube Nó Pet 2.0

| ID | Funcionalidade | Fase | Prioridade | Status | Dependências | Arquivos | Testes, pendências e riscos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1.01 | Diagnóstico e roadmap | 1 | P0 | Concluído | Repositório local | docs, README | Arquitetura, fases, riscos e rollback registrados |
| F1.02 | Backup e migração | 1 | P0 | Concluído | Dependências Node e SQLite | scripts/apply-migration.ts, prisma | Backup restaurado e 18 tabelas comparadas. Repetição e rollback por falha de integridade validados em banco v1 isolado |
| F1.03 | Segurança essencial | 1 | P0 | Concluído | Sessões, autorização e configuração | src/lib, src/app/api, .env.example | Bloqueio de conta pendente, liberação experimental e cota transacional confirmados via HTTP |
| F2.01 | Cadastro e permissões | 2 | P0 | Concluído | Fase 1 | cadastro, auth, conta e rotas de pets | Confirmação, consentimento, limites e retorno ao Essencial testados localmente |
| F2.02 | Catálogo e cobrança no Clube | 2 | P0 | Concluído | Fase 1 | admin/planos, billing, webhook, migração de ofertas | Painel auditado e versões de oferta mensal/anual validados com eventos sintéticos |
| F2.03 | Validação comercial do Mercado Pago e Resend | 2 | P0 | Aguardando configuração externa | Ofertas, webhook e ambiente de e-mail de teste | docs/BILLING.md | Conferir configuração do provedor e o fluxo de compra e de entrega com os serviços externos |
| F3.01 | Administração completa | 3 | P0 | Concluído (escopo local) | Fases 1–2 e módulos das Fases 5–6 | admin, docs/ADMIN.md | Shell modular, rotas/APIs admin por módulo, sem `window.alert/confirm`, autorização server-side e `Cache-Control: private, no-store`. Módulos das Fases 5–6 têm operação administrativa local. |
| F3.02 | Navegação modular e consultas de pets | 3 | P0 | Concluído | Fase 2 | admin/layout, componentes admin, api/admin/pets | Rotas, menu responsivo, breadcrumbs, filtros, paginação e minimização de dados. |
| F3.03 | Indicadores, integrações e monitoramento | 3 | P0 | Concluído (com limites) | Dados existentes e diretório de backups | api/admin, admin-metrics, admin-backups, analytics | Cadastros por período (America/Sao_Paulo), MRR/ARR/ARPU conhecidos, integrações por presença de config, monitoramento/execuções/inventário de backups. Analytics avançado/funis/coortes/CAC/LTV marcados como dados insuficientes até instrumentação first-party. |
| F3.04 | Auditoria e ações de acesso | 3 | P0 | Concluído | AdminAuditLog e sessão | api/admin/audit, users, grants, plans, finance, security | Filtros de auditoria, falhas de login auditadas, consentimentos visíveis, acesso/sessões com justificativa+confirmação+auditoria transacional; concessões promocionais com validade. |
| F3.05 | Identidades e segurança administrativa | 3 | P0 | Concluído (com fallback legado) | Migração compatível e variáveis de ambiente | admin-auth, admin-mfa, admin-permissions, api/admin/security, SecurityPanel | Contas individuais, RBAC, TOTP, recuperação de uso único, reautenticação recente, revogação de sessões e gestão de admins. Fallback legado por ambiente preservado; validação final operacional depende de configuração real. |
| F3.06 | Módulos comerciais/comunicação ampliados | 3 | P1/P2 | Parcial (escopo local) | Fases 5–7 | docs/ADMIN.md | Tags, produtos, parceiros, benefícios, campanhas e atribuição têm base administrativa local. Conteúdo editorial, chamados e integrações externas de comunicação seguem pendentes, sem dado fictício. |
| F4.01 | Landing e tutor | 4 | P0 | Concluído (escopo local) | Fases 1–3 | landing, app, login | Landing, cadastro, app do tutor, acessibilidade e PWA ajustados; validação manual de dispositivos pendente |
| F5.01 | Tags e produtos | 5 | P1 | Concluído (escopo local) | Fases 1–4 | Prisma, admin e tutor | Lotes, ativação/vinculação, QR/NFC e operação administrativa; leitura física de QR/NFC pendente de teste manual |
| F6.01 | Parceiros e benefícios | 6 | P1 | Concluído (escopo local) | Fases 1–4 | Prisma, admin e tutor | Parceiros, benefícios, campanhas, atribuição e preferências de notificação; área do parceiro desabilitada até ter autenticação própria |
| F7.01 | Comunicação e retenção | 7 | P2 | Concluído (escopo local) | Fases 1–6 | notificações, analytics e retenção | Canais centralizados com preferências, logs, dedupe, rate limit, orçamento de WhatsApp, caixa interna, modelos de e-mail, central admin com reprocessamento e retenção não manipulativa. Envios reais e CAC/LTV dependem de provedor e instrumentação |
| F8.01 | Privacidade e infraestrutura | 8 | P0 | Concluído (escopo local) | Fase 1 e validação de cada fase | uploads, PWA, domínio e SEO | Revisão OWASP aplicada, migrações locais aplicadas com backup, `tsc`, 67 testes e build aprovados. Testes manuais em dispositivo e configurações externas pendentes |
| F9.01 | Modelos e APIs | 9 | P0 | Concluído (avaliação local) | Requisitos de cada módulo | prisma e src/app/api | Esquema avaliado sem criar entidades redundantes; contratos e permissões documentados em docs/DATA-MODEL.md e docs/API.md |
| F10.01 | Verificação | 10 | P0 | Concluído (local) | Ambiente local e fixtures | testes | `npx prisma validate/generate`, `npx tsc --noEmit`, `npm test` (108/108, incluindo integração em banco temporário), `npm run test:e2e` e `npm run build` aprovados. Validação manual por cliques e em dispositivo físico pendente |
| F11.01 | Entrega | 11 | P0 | Aguardando configuração externa | Validação das fases | docs e README | Documentação consolidada e validada localmente. Migração/publicação em produção dependem de autorização explícita, backup e configuração externa |

## Verificação da Fase 1

- `npm ci` instalou as dependências do lockfile. A branch `feature/clube-no-pet-v2` manteve o trabalho local anterior.
- `npm test` passou com 33 testes de acesso, sincronização de cobrança, Mercado Pago e avistamentos.
- `db:backup` e `db:migrate` foram executados sobre dados sintéticos criados com o esquema completo da v1. O backup foi restaurado em outro arquivo. A comparação cobriu registros e contagens de 18 tabelas, além do anexo de teste. Reaplicar a migração manteve um único registro de versão. A cópia com referência inválida confirmou que o executor reverte alterações e preserva o estado anterior.
- `prisma migrate diff` confirmou que o banco migrado corresponde ao esquema Prisma, incluindo o registro de migrações. Duas execuções de `db:seed-plans` no banco isolado mantiveram 3 planos, 5 preços e 41 permissões.
- O login e a resolução de sessões passaram a exigir a verificação de e-mail quando pendente. O consumidor administrativo de códigos de recuperação passou a interpretar o campo `status` devolvido pelo serviço.
- O cadastro gratuito e o catálogo novo usam `FREEMIUM_PREVIEW_ENABLED`. A liberação permanece desativada por padrão. Contas legadas mantêm o cadastro de pets e contas novas usam validação transacional da cota.
- `npx tsc --noEmit` e `npm run build` passaram com o esquema final. Em `npm run dev`, o ensaio confirmou login legado, recusa de login e sessão de contas pendentes, proteção das APIs do tutor, painel e cron, acesso público pelo QR sem coordenadas e histórico autenticado. Das duas criações concorrentes com cota de um pet, uma retornou 201 e a outra 403.
- A primeira execução do teste administrativo carregou as configurações do ambiente local e o Resend aceitou uma solicitação para um endereço sintético `example.test`. O ensaio final confirmou o isolamento das credenciais de integrações e a resposta 503 do envio administrativo sem Resend configurado.

A Fase 1 está concluída no ambiente local. A Fase 2 reúne a integração do cadastro com a interface, a composição comercial e os mapeamentos do Mercado Pago. A migração e o lançamento em produção dependem de autorização.

## Verificação da Fase 2

- A migração `20261211_freemium_offers` foi aplicada duas vezes em uma cópia isolada. O executor criou o backup, a segunda aplicação foi idempotente e o `prisma migrate diff` confirmou o esquema.
- `npm test` passou com 37 testes, incluindo extração de oferta e valor em BRL, precedência de reembolso sobre aprovação simultânea, retorno ao Essencial e respeito a uma suspensão administrativa.
- `npm run build` compilou e checou os tipos da aplicação com o esquema final.
- O ensaio HTTP em uma cópia separada confirmou cadastro sem cartão, consentimento obrigatório, código de uso único, cota de pets, edição e auditoria de ofertas, verificação do Hottok, mapeamentos mensal e anual, assinatura em vigor após cancelamento, idempotência e retorno ao Essencial após reembolso com pets e histórico de peso preservados. O servidor de desenvolvimento do workspace permaneceu disponível. O ensaio usou credenciais e dados sintéticos, com e-mail e push externos ausentes.
- Os ensaios HTTP adicionais confirmaram a janela de dez localizações recentes no Essencial, a recusa de anexos acima da cota sem deixar arquivo residual e o upload e a leitura privada quando o plano permite.
- A conciliação usa o relatório do Mercado Pago e a exportação do Clube. O reprocessamento usa o reenvio da notificação pelo Mercado Pago. O ensaio em conta externa e a publicação seguem pendentes de configuração e autorização.


## Fase 5 — Tags inteligentes e produtos físicos (base local)

### Entregue neste ciclo (local)
- Schema Prisma: `TagBatch`, `Tag`, `TagEvent`, `Product` + relações em User/Pet (migração `prisma/migrations/20261212_tags_products/migration.sql`, aplicada localmente em `prisma/dev.db` após backup).
- Tags: token público não enumerável (`/tag/[token]`) + código de ativação separado armazenado como hash SHA-256; geração em lote; exportação CSV sem código de ativação.
- Ciclo de vida com validação server-side e auditoria/eventos (`generated` → `in_production` → `available` → `distributed` → `sold` → `activated` → `linked`, além de `blocked/replaced/revoked`).
- Página pública `/tag/[token]`: sem dados pessoais quando não vinculada/bloqueada/revogada/substituída; quando vinculada redireciona para `/encontrado/[recoveryToken]` existente (preserva QR/NFC antigos).
- Tutor (Conta): ativar/vincular por código + pet (comprovação de posse), listar, copiar/abrir link da tag, desvincular e bloquear. Claim transacional evita dupla vinculação simultânea.
- Admin: módulos Tags/Produtos (RBAC `tags.*`/`products.*`), lotes, consulta, mudança de status com motivo, exportação CSV, página de impressão/QR (`/admin/tags/imprimir`) e endpoint SVG por tag (`/api/admin/tags/:id/qr`). Produtos/ofertas em rascunho; botão cria ofertas sugeridas da Fase 5 como rascunho.
- Operação assistida (admin): vinculação/reassign/transferência com e-mail do titular + ID do pet + motivo obrigatório; transferência entre titulares registrada em evento/auditoria; substituição marca tag como substituída e remove vínculo do pet.

### Validação local
- Backup: `backups/clube-20261212T171743Z.db`; pré-migração: `backups/pre-migracao-20261212_tags_products-20261212T171753Z-09656d6e-3560-4319-999f-1ba978fdaf72.db`.
- Migração `20261212_tags_products` aplicada e verificada no SQLite local.
- Smoke HTTP local (build/start): login admin, criação de lote, página pública antes do vínculo (sem dados pessoais), ativação/vinculação por código, redirect para `/encontrado/[recoveryToken]`, desvincular, revincular, bloquear e revogar. Sem vazamento de dados pessoais nas páginas neutras/bloqueadas.
- `npx tsc --noEmit`, `npm test` (46/46) e `npm run build` passaram.

### Limites / pendências
- Smoke manual por cliques na UI do navegador não foi executado nesta sessão (o smoke foi por HTTP/API no app rodando). Validação em dispositivo físico (câmera/QR e leitura NFC nativa do celular) depende de teste manual com tag/URL real.
- Transferência entre contas é assistida por admin (com comprovação/motivo/auditoria), não self-service no app.
- Checkout/pedidos/estoque/logística completos permanecem fora do escopo desta entrega (fase seguinte/comercial).
- Antes de aplicar em banco com dados reais/produção: backup e autorização explícita.

## Fase 6 — Parceiros, benefícios, B2B2C e notificações (base local)

### Entregue neste ciclo (local)
- Schema Prisma: `Partner`, `Benefit`, `BenefitRedemption`, `Campaign`, `AcquisitionLead` e `NotificationPreference` + relações em `User`/`TagBatch`, além de `LegalSettings.attributionRetentionDays` (migrações `20261212_phase6_partners_benefits`, `20261212_notification_preferences` e `20261212_attribution_retention`, aplicadas no `prisma/dev.db` após backup).
- Admin de parceiros e benefícios (RBAC `partners.*`, `benefits.*`): CRUD, filtros, auditoria e contagens de uso.
- Relatório agregado por parceiro (`GET /api/admin/partners/[id]/report`): origens, campanhas, resgates, benefícios e tags. Nenhum dado pessoal de tutor é retornado.
- Admin de campanhas/afiliados (`/admin/campanhas`, RBAC `affiliates.*`): criação/edição de campanhas por UTM, vínculo opcional a parceiro e contagem de cadastros atribuídos.
- QR Code do link de indicação do parceiro no painel de parceiros (gerado no navegador e baixado como PNG).
- Atribuição first-touch centralizada em `src/lib/acquisition.ts` e `src/lib/attribution.ts`: `ref` + `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, com descarte de valores que pareçam PII. Regras em `docs/ATRIBUICAO.md`.
- Tutor: aba **Benefícios** com filtros e resgate confirmado server-side; área do tutor nunca expõe dados internos do parceiro.
- Preferências de notificação por categoria/canal (`NotificationPreference`, `/api/notification-preferences`, cartão na Conta): segurança, saúde, avistamentos, assinatura, suporte, benefícios e marketing. Segurança é sempre ativa, marketing é opt-in; desde a Fase 7, lembretes de saúde e avistamentos passam pelo `dispatchNotification` e respeitam as preferências de cada canal.
- Integração de WhatsApp apenas via API oficial configurável (`src/lib/whatsapp.ts`), sem envio quando o canal não está habilitado em **Admin → Integrações**. As credenciais ficam cifradas em `IntegrationCredential`. Na Fase 7, o opt-in/opt-out passou para `User.whatsappOptInAt`/`whatsappOptOutAt`, com telefone informado pelo tutor e remoção a qualquer momento; as preferências de categoria continuam em `NotificationPreference`.
- Documentação operacional: [docs/ATRIBUICAO.md](ATRIBUICAO.md) (regras first-touch, sanitização e limites de relatório) e [docs/SEGURANCA-E-LGPD.md](SEGURANCA-E-LGPD.md) (cabeçalhos, CSRF, uploads, retenção e pendências de produção).
- `/parceiro` permanece desabilitada (página de preparação, `noindex`) até existir autenticação e autorização próprias do parceiro.
- Retenção das origens de aquisição configurável em **Admin → Documentos legais e oferta → Configurações do sistema** (`ATTRIBUTION_RETENTION_DAYS` como fallback); `npm run db:prune` remove `AcquisitionLead` além do prazo.

### Validação local
- Backup antes da migração de notificações: `backups/clube-20261212T232830Z.db`; pré-migração: `backups/pre-migracao-20261212_notification_preferences-20261212T232840Z-8531c75f-5934-4542-8ff7-a09de587f84d.db`.
- Backup antes da retenção de atribuição: `backups/clube-20261212T235141Z.db`; pré-migração: `backups/pre-migracao-20261212_attribution_retention-20261212T235145Z-b23a5d5e-bc43-4bf9-bd77-90ca614b449d.db`. A coluna `attributionRetentionDays` foi verificada com valor padrão `730`.
- `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, `npm test` (46/46) e `npm run build` executados após as mudanças.
- Smoke HTTP local em produção (`next start`): login administrativo legado, `/api/admin/campaigns` e `/api/admin/partners` com 200, relatório de parceiro de validação com 200 e contagens zeradas, `/admin/campanhas` renderizado, endpoints de tutor sem sessão retornando 401 e `/parceiro` com `noindex`. O parceiro temporário do smoke foi removido; nenhum parceiro, benefício ou campanha fictício permaneceu no banco.
- O fluxo de atribuição reutiliza a regra first-touch nas rotas de cadastro e confirmação de e-mail; uma falha de atribuição nunca impede a criação/verificação da conta.

### Limites / pendências
- Nenhum parceiro, benefício ou campanha real foi cadastrado no banco local (sem dados fictícios).
- Envios reais de e-mail/WhatsApp/push e relatórios de CAC/LTV dependem de provedor, consentimento e instrumentação externos.
- `/parceiro` exige autenticação própria, escopo de dados e trilha de auditoria antes de ser habilitada.
- Sem dados reais, os relatórios por parceiro aparecem zerados; funis/coortes/CAC/LTV permanecem “dados insuficientes”.
- Validação por cliques na UI e leitura física de QR/NFC continuam pendentes de teste manual.


## Fase 7 — Comunicação, retenção e crescimento (base local)

### Entregue neste ciclo (local)
- Schema Prisma: `User.whatsappPhone`, `whatsappOptInAt` e `whatsappOptOutAt`; `LegalSettings.whatsappCostCents` e `whatsappMonthlyBudgetCents`; modelos `Notification`, `NotificationLog` e `EmailTemplate` (migração `20261212_phase7_notifications`, aplicada no `prisma/dev.db` após backup).
- Serviço central `src/lib/notifications.ts`: `dispatchNotification` decide canal por categoria/tipo/preferência, registra cada tentativa em `NotificationLog`, aplica deduplicação por chave, limite diário por canal, orçamento de WhatsApp, mascaramento de destinatário e caixa interna (`inapp`). Falha de um canal não impede os demais.
- E-mail transacional via Resend em `src/lib/email-delivery.ts`, com modelos em texto simples em `src/lib/email-templates.ts` (variáveis permitidas, renderização literal e sem HTML/código executável). Padrões no código; personalização no banco sem novo build.
- WhatsApp somente pela API oficial (`src/lib/whatsapp.ts`): opt-in/opt-out e telefone na Conta, template aprovado, categoria, custo/orçamento, rate limit, tratamento de falha e proteção contra duplicidade. Sem o canal habilitado e as credenciais configuradas em **Admin → Integrações**, o envio fica bloqueado e registrado.
- Preferências por categoria/canal ampliadas para `inapp`; segurança permanece sempre ativa; marketing é opt-in; avisos essenciais não são silenciados por configuração comercial.
- Tutor: `/api/account/whatsapp` (consentimento e remoção do telefone), `/api/notifications` (caixa interna, listar/marcar lidos), cartão de consentimento e caixa de avisos na aba Conta.
- Lembretes de saúde e avistamentos refatorados para usar o dispatch central, sem bloquear todos os canais quando o VAPID não está configurado.
- Admin de notificações: `GET/POST /api/admin/notifications` com filtros (canal, categoria, tipo, status, busca e período), paginação, contagens e reprocessamento seguro com auditoria; `POST /api/admin/notifications/send` para comunicação em massa segmentada (opt-in de marketing ou lista explícita de até 50 contas, confirmação `ENVIAR`, sem WhatsApp em massa); `POST /api/admin/retention/run`.
- Modelos de e-mail no admin: `GET/PUT /api/admin/email-templates` (visualizar, editar, ativar, restaurar padrão e validar variáveis) e `POST /api/admin/email-templates/test` (teste para o e-mail do admin).
- Retenção útil e não manipulativa em `src/lib/retention-plan.ts` e `src/lib/retention.ts`: renovação próxima, identificação ausente/bloqueada, perfil incompleto, histórico de saúde vazio e benefícios sem resgate. As contas são percorridas em lotes, com no máximo um lembrete por conta a cada mês (dedupe mensal por conta). Nada de gamificação, pontos ou pressão.
- Cron diário `GET/POST /api/cron/retention` protegido por `CRON_SECRET` (além da execução manual no painel).
- Atribuição de ativação de tag registrada em `TagEvent.metadata` com origem first-touch, campanha, código e lote/parceiro, sem dados pessoais. Relatório agregado `GET /api/admin/attribution` e seção em Campanhas mostram cadastros, ativações, assinaturas, tags vendidas/ativadas e resgates, apenas contagens.
- Configurações operacionais de custo/orçamento de WhatsApp expostas em **Admin → Documentos legais e oferta → Configurações do sistema**. As credenciais de integração ficam cifradas no banco via **Admin → Integrações**, onde também se edita a chave pública e o assunto de **Web Push**; os demais segredos seguem apenas no ambiente.
- Documentação atualizada: README (canais, retenção e cron), [docs/ADMIN.md](ADMIN.md) (central, modelos, minimização e limites) e `.env.example`.

### Validação local
- Backup pré-migração: `backups/pre-migracao-20261212_phase7_notifications-20261213T004722Z-5a70d5a6-89af-4d1f-9167-9aeb468753cf.db`. O banco `prisma/dev.db` tem a migração aplicada e o schema validado.
- `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, `npm test` (59/59) e `npm run build` aprovados.
- Foram adicionados testes puros para os modelos de e-mail/WhatsApp e para o planejamento de retenção. Nenhum teste usa dados fictícios de tutores no banco.
- A central e os painéis não fazem envio real sem provedor. Nenhuma migração ou publicação foi feita em produção nesta sessão.

### Limites / pendências
- Envio real de WhatsApp, e-mail e push depende de configuração/autorização externa; a central registra intenção, bloqueio e histórico sem afirmar entrega.
- Confirmação de entrega de WhatsApp (“delivered”) depende do webhook/relatório da plataforma oficial; o campo existe, mas o evento externo não é simulado.
- Validação por cliques na UI e em dispositivo físico (câmera/QR/NFC) continua pendente de teste manual.
- CAC/LTV/funis/coortes seguem “dados insuficientes” até instrumentação first-party real.
- Nenhum parceiro, benefício, campanha ou modelo de e-mail personalizado fictício foi deixado no banco local.

## Fase 8 — Segurança, privacidade e infraestrutura (base local)

### Entregue neste ciclo (local)
- **Proteção de origem/CSRF:** `src/proxy.ts` valida `Origin`/`Sec-Fetch-Site` nas APIs que alteram dados (`src/lib/request-origin.ts`, com testes). Webhooks e cron sem `Origin` seguem autenticados por segredo próprio.
- **Rate limit persistente:** modelo `RateLimitBucket` (chave com hash SHA-256, janela e contador) e `persistentRateLimit` aplicados a login, cadastro, verificação de e-mail, redefinição de senha, código por e-mail, login administrativo e exportação de conta, com fallback em memória.
- **Segredos e sessões:** comparação timing-safe de `CRON_SECRET` (`src/lib/cron-auth.ts`) e de `passwordSetupHash`; inscrição de push não transfere mais o endpoint entre contas; resgate de benefício nega plano restritivo desconhecido.
- **Uploads:** limite por `Content-Length`, tipo real por magic bytes, extensão derivada dos bytes, diretório `0700`/arquivos `0600`, rate limit por conta, cota para contas legadas, `attachment` + CSP `sandbox` + `noindex` na leitura, e validação server-side da foto do pet como data URL de imagem.
- **LGPD:** exportação ampliada (termos, WhatsApp, preferências, tags, benefícios, atribuição e sessões) com limite de 3/h; atualização do nome em `PATCH /api/account/profile`; controles explícitos para contato, ficha de emergência, vacinas e observações na página pública (`recoveryShare*`), com contato do tutor opt-in.
- **PWA:** o service worker não troca de versão sozinho; o app avisa, pede confirmação e recarrega após `SKIP_WAITING`. Cache restrito a estáticos, sem APIs ou páginas autenticadas.
- **Retenção e backups:** expurgo central em `src/lib/prune-data.ts` (sessões, códigos, auditoria, avistamentos, notificações, eventos de tag, resgates, contadores) disponível em `npm run db:prune` e no cron `/api/cron/prune`; backups passam a ser retidos por idade (`BACKUP_RETENTION_DAYS`, padrão 14 dias) e a limpeza cobre também pastas `uploads-*`.
- **Domínio e SEO:** URL pública centralizada em `resolveSiteUrl()` (painel com fallback de ambiente), sem domínio fixo em componentes; canonical/Open Graph nas páginas legais; `robots.txt` bloqueia rotas de token e áreas privadas; guia [docs/MIGRACAO-DE-DOMINIO.md](MIGRACAO-DE-DOMINIO.md).
- **Performance:** `html2canvas-pro` passou a ser carregado sob demanda ao baixar o RG.

### Validação local
- Migrações `20261213_phase8_rate_limit` e `20261213_phase8_recovery_sharing` aplicadas no `prisma/dev.db` com cópia prévia em `backups/`.
- `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, `npm test` (67/67) e `npm run build` aprovados.
- Nenhuma migração ou publicação foi feita em produção.

### Limites / pendências
- Validação manual por cliques, leitura física de QR/NFC e testes de acessibilidade/performance em dispositivo real seguem pendentes.
- Antivírus, armazenamento externo e remoção de EXIF de anexos de imagem dependem de ferramenta/serviço externo.
- Troca de e-mail com verificação, histórico de consentimentos e `/parceiro` autenticado seguem pendentes.
- CSP ainda usa `'unsafe-inline'` para estilos; domínios reais de checkout/imagens precisam ser revisados antes de produção.
- Migração para o domínio definitivo, reativação de push e publicação em produção dependem de configuração e autorização explícita.

## Fase 9 — Modelos de dados e APIs (avaliação local)

### Entregue neste ciclo (local)
- [docs/DATA-MODEL.md](DATA-MODEL.md): visão de todos os modelos existentes, relações, índices, regras de exclusão (`Cascade`/`SetNull`/sem FK), responsabilidades por domínio, retenção e justificativa para cada entidade sugerida no §65 que **não** foi criada.
- [docs/API.md](API.md): convenções, autenticação do tutor e da administração, matriz de papéis/permissões, proteções (origem/CSRF, rate limit, upload), tabela de erros, catálogo de rotas por área com métodos e contratos resumidos, limites de tentativas, cron, webhook e mapeamento das rotas de referência do §66.

### Decisões
- Nenhuma tabela nova foi criada: as entidades do §65 ou já existem com outro nome (`Benefit`, `BillingSubscription`, `PlanPrice`, `TagEvent`, `AcquisitionLead`) ou dependem de fluxos ainda inexistentes (pedidos, estoque, chamados, CMS, analytics first-party).
- Rotas funcionais foram preservadas; a referência do §66 é documentada como mapeamento, não como renomeação.
- `Feature`, `AdminRole` e `AdminPermission` permanecem definidos em código (`src/lib/features.ts`, `src/lib/admin-permissions.ts`), evitando duplicidade de fonte de verdade.

### Validação local
- Documentação derivada do `prisma/schema.prisma` atual e do inventário real de `src/app/api` (métodos e permissões lidos de cada rota).
- `npx prisma validate`, `npx tsc --noEmit`, `npm test` (67/67) e `npm run build` aprovados após a Fase 8; a Fase 9 não alterou código executável.

### Limites / pendências
- Checkout/pedidos/estoque, chamados de suporte, CMS de conteúdo e analytics first-party continuam fora do escopo até existir fluxo real.
- A validação manual das rotas na interface e em dispositivo físico permanece pendente.

## Fase 10 — Testes e critérios de aceitação (base local)

### Entregue neste ciclo (local)
- **Testes unitários novos:** `entitlements.test.ts` (plano gratuito, assinatura, downgrade sem apagar dados, concessão, limites, recursos), `attribution.test.ts` (normalização e descarte de PII), `session-token.test.ts` (token válido, adulterado, segredo diferente, expirado e incompleto), `pet-form.test.ts` (telefone, foto como data URL de imagem, campos obrigatórios) e inclusão de `tags.test.ts` no script.
- **Testes de integração reais** (`database.integration.test.ts`) em banco SQLite temporário criado com o esquema Prisma, sem tocar no banco de desenvolvimento:
  - limite persistente grava apenas hash da chave e reinicia após reset;
  - exclusão de conta remove dados pessoais por cascata e preserva cobrança;
  - exclusão do titular preserva a tag física anulando vínculos;
  - assinatura, concessão e expiração de plano sem apagar pets (downgrade);
  - ativação simultânea da mesma tag por duas contas: exatamente uma vence;
  - resgate de benefício respeita plano, vigência, estoque e limite por usuário;
  - expurgo remove registros vencidos e mantém os recentes.
- **Refatoração para testar código real:** a ativação de tag (`src/lib/tag-activation.ts`) e o resgate de benefício (`src/lib/benefit-redemption.ts`) saíram das rotas para funções de domínio; as rotas continuam com o mesmo contrato. O token de sessão foi isolado em `src/lib/session-token.ts` e reexportado por `src/lib/auth.ts`.
- **Teste end-to-end por HTTP** (`scripts/e2e-smoke.ts`, `npm run test:e2e`): sobe o build de produção em porta livre com banco temporário, cria um titular, entra por login, lista/cria pet, ativa a identificação pública, valida a página do pet, o redirecionamento da tag para o QR antigo, o bloqueio de origem cruzada, a exportação LGPD, o cron autenticado e o logout com revogação da sessão.

### Validação local
- `npm test`: 108 testes, 108 aprovados.
- `npm run test:e2e`: aprovado (requer `npm run build`).
- `npx tsc --noEmit` e `npm run build` aprovados.
- Os testes de integração usam banco temporário e o E2E usa banco/porta temporários; nenhum dado de desenvolvimento foi alterado.

### Cobertura do §67
- **Automatizado:** cadastro (regras de formulário e limites), sessão/token, revogação, limite de tentativas, planos/limites/upgrade/downgrade/expiração/versionamento, webhook válido/inválido/duplicado/fora de ordem/renovação/cancelamento/reembolso/mapeamento (testes existentes), titularidade de pets, QR antigo (redirecionamento da tag), perfil público, avistamento duplicado (testes existentes), ativação simultânea/bloqueio/código inválido/vinculação de tags, elegibilidade/limite/estoque de benefícios, permissões administrativas, backup/migração já validados nas fases anteriores, cron, notificações (modelos/retenção) e PWA (manifesto/SW no E2E e build).
- **Manual ou dependente de ambiente:** verificação de e-mail com provedor real, recuperação de senha de ponta a ponta com envio real, login administrativo com MFA no navegador, acesso compartilhado entre tutores na UI, transferência autorizada de tag pelo painel, restauração de backup em ambiente isolado (documentada nas fases 1–2), compatibilidade mobile, mudança de domínio e leitura física de QR/NFC.

### Limites / pendências
- Sem provedor de e-mail, os fluxos de verificação e recuperação não podem ser exercitados de ponta a ponta com envio real.
- O E2E não faz login administrativo porque o painel exige MFA; a autorização por perfil é coberta por testes unitários e pela validação HTTP das fases anteriores.
- Testes de interface por cliques, em dispositivo físico e em múltiplas resoluções continuam pendentes de ferramenta/ambiente.

## Fase 11 — Documentação e entrega (consolidação local)

### Entregue neste ciclo (local)
- `docs/ARCHITECTURE.md`: camadas, ciclo de requisição, módulos de domínio, dados, PWA, integrações, configuração, operação e decisões arquiteturais.
- `docs/PRIVACY.md`: categorias de dados, bases legais mapeadas (sujeitas a revisão jurídica), fluxo do QR, notificações, atribuição, retenção, direitos e terceiros.
- `docs/TAGS.md`: conceito, modelos, ciclo de vida, ativação atômica, compatibilidade QR/NFC, administração e testes.
- `docs/PARTNERS.md`: parceiros, benefícios, regras de resgate, campanhas, atribuição, isolamento de dados e pendências.
- `docs/DEPLOYMENT.md`: requisitos, ambiente, banco, build, systemd, proxy/HTTPS, cron, webhooks, notificações, backups, monitoramento, migração, rollback e checklist.
- `docs/BACKUP-RESTORE.md`: o que é copiado, proteção, criação, restauração isolada, rollback e teste registrado.
- `docs/TESTING.md`: comandos, arquivos, integração, E2E, cobertura do §67 e checklist manual.
- `docs/CHANGELOG.md`: histórico das Fases 1–11 sem declarar lançamento público.
- `README.md`: índice de documentação, testes e limpeza atualizados.
- `AGENTS.md`: regras de domínio testável, banco temporário nos testes, atualização de DATA-MODEL/API e comandos de verificação.
- `.env.example`: comentário do `CRON_SECRET` cobrindo as três rotas de cron.
- `docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md` e `docs/CLUBE-NO-PET-2.0-ROADMAP.md`: notas de atualização das Fases 8–11.

### Decisões
- Documentos existentes foram atualizados em vez de duplicados: `ADMIN.md` é o guia administrativo, `SEGURANCA-E-LGPD.md` é o documento de segurança e a política de privacidade publicada fica em `/legal/privacidade`, complementada por `PRIVACY.md`.
- Nenhum recurso externo, domínio, provedor ou infraestrutura foi alterado.
- Nenhuma versão pública foi declarada.

### Validação local
- `npx prisma validate`, `npx tsc --noEmit`, `npm test` (108/108), `npm run test:e2e` e `npm run build` aprovados ao final das Fases 8–11 e das melhorias de UI/UX.
- Links internos da documentação verificados.
- Nenhuma migração ou publicação em produção.

### Limites / pendências
- Publicação em produção, troca de domínio, merge na branch principal e alterações externas exigem autorização explícita.
- Integrações reais (e-mail, WhatsApp, push, Mercado Pago), validação em dispositivo físico e testes de interface permanecem pendentes de ambiente.
- A entrega está pronta para revisão; não é uma declaração de prontidão para produção.


