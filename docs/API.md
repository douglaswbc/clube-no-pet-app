# API

Este documento descreve as rotas HTTP existentes no Clube Nó Pet 2.0: acesso, contratos resumidos, erros e permissões. A referência de organização está no `TASK.md` (§66), mas rotas funcionais foram preservadas em vez de renomeadas.

## Convenções

- **Base:** mesma origem da aplicação. Não há API versionada em `/v1`; o contrato é o caminho atual.
- **Formato:** JSON em requisições e respostas, exceto anexos (`multipart/form-data`), CSV, SVG, ICS e o download da exportação.
- **Identificadores:** `cuid`/UUID opacos. O cliente nunca define `userId`, `petId`, `partnerId`, `benefitId` como prova de titularidade: o servidor confere o vínculo na sessão.
- **Datas:** ISO 8601 em `DateTime`; datas de calendário do tutor em `AAAA-MM-DD`.
- **Cache:** respostas pessoais e administrativas usam `Cache-Control: private, no-store` ou `no-store`. A página pública do token usa `noindex`.

## Autenticação e autorização

### Tutor

- Sessão por cookie `clube_no_pet_session` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção).
- O token de sessão carrega `userId`, e-mail, nome, `sessionVersion` e `sessionId`.
- `getSessionUser()` valida a sessão no servidor. Contas com restrição de assinatura usam `allowRestricted` apenas nas rotas de conta que precisam funcionar para renovação.
- Alterar a senha, revogar sessões ou excluir a conta incrementa `sessionVersion`, invalidando sessões antigas.

### Administração

- Cookie próprio `clube_no_pet_admin_v2` (`HttpOnly`, `SameSite=Strict`, `Secure` em produção).
- `getAdminSession(permission)` exige sessão administrativa válida, permissão específica e, em operações de escrita/exportação, autenticação recente (reautenticação).
- Papéis e permissões ficam em [`src/lib/admin-permissions.ts`](../src/lib/admin-permissions.ts).

| Papel | Permissões |
| --- | --- |
| `superadmin` | Todas |
| `operations` | Visão geral, usuários, pets, cobrança (leitura), planos (leitura), comunicação, integrações, monitoramento, tags, produtos, parceiros, benefícios |
| `finance` | Visão geral, métricas, cobrança (leitura/escrita/exportação), planos (leitura), financeiro (leitura/exportação), afiliados (leitura) |
| `support` | Usuários (leitura), pets (leitura), tags (leitura) |
| `marketing` | Métricas, planos (leitura), produtos (leitura), parceiros (leitura), benefícios (leitura/escrita), afiliados (leitura/escrita) |

Permissões disponíveis: `overview.read`, `metrics.read`, `users.read/write/export`, `pets.read`, `billing.read/write/export`, `plans.read/write`, `legal.read/write`, `communication.read/write`, `integrations.read`, `monitoring.read`, `audit.read`, `security.write`, `finance.read/export`, `tags.read/write`, `products.read/write`, `partners.read/write`, `benefits.read/write`, `affiliates.read/write`.

### Proteções transversais

- **Origem/CSRF:** `src/proxy.ts` aplica `src/lib/request-origin.ts` a `/api/:path*`. Métodos mutáveis com `Origin`/`Sec-Fetch-Site` de outra origem recebem `403`. Webhooks e cron não enviam `Origin` e são autenticados por segredo próprio.
- **Rate limit:** contadores persistentes em `RateLimitBucket` (hash da chave) para autenticação; fallback em memória se o banco falhar. Rotas públicas de avistamento usam limite em memória por IP.
- **Uploads:** máximo de 5 MB por anexo de vacina; tipo detectado por magic bytes; o arquivo é privado e servido apenas ao titular do pet.
- **Minimização:** logs e relatórios usam destinatário mascarado, contagens e nenhum segredo. A página pública do pet não retorna coordenadas.

### Limites de tentativas

| Rota | Chave | Limite | Janela |
| --- | --- | --- | --- |
| `POST /api/auth/login` | IP | 12 | 10 min |
| `POST /api/auth/login` | e-mail | 10 | 10 min (reset no sucesso) |
| `POST /api/auth/register` | IP / e-mail | 8 / 3 | 1 h |
| `POST /api/auth/verify-email` | IP | 15 | 15 min |
| `POST /api/auth/email-code` | IP / e-mail | 10 / 5 | 1 h |
| `POST /api/auth/reset-password` | IP / e-mail | 10 / 8 | 15 min |
| `POST /api/admin/session` | IP / IP+e-mail | 20 / 5 | 15 min (reset no sucesso) |
| `POST /api/admin/security` | identidade | 15 | 15 min |
| `GET /api/account/export` | conta | 3 | 1 h |
| `POST /api/pets/[id]/vaccinations/[vaccinationId]/attachment` | conta | 20 | 1 h |
| `POST /api/public/pets/[token]/sightings` | IP | 30 | 10 min |
| `POST /api/public/pets/[token]/sightings/[sightingId]/location` | IP+token | 12 | 10 min |

## Erros

| Status | Significado | Corpo típico |
| --- | --- | --- |
| `400` | Dados inválidos (Zod ou regra de negócio) | `{ "error": "..." }` ou `{ "error": "...", "fieldErrors": { ... } }` |
| `401` | Sem sessão, código/senha inválidos ou sessão expirada | `{ "error": "..." }` |
| `403` | Sem permissão, origem não permitida, recurso do plano ausente ou reautenticação necessária | `{ "error": "..." }` |
| `404` | Registro inexistente ou não pertencente ao titular | `{ "error": "..." }` |
| `409` | Conflito de estado (e-mail já cadastrado, tag já vinculada, sessão mudou) | `{ "error": "..." }` |
| `413` | Corpo/arquivo acima do limite | `{ "error": "..." }` |
| `429` | Limite de tentativas | `{ "error": "..." }` + `Retry-After` |
| `500` | Falha inesperada (sem detalhes internos na resposta) | `{ "error": "..." }` |
| `502/503` | Dependência externa indisponível (e-mail, provedor) | `{ "error": "..." }` |

Rotas que retornam dados sob `404` usam a mesma resposta para “não existe” e “não é seu”, evitando enumeração.

## Rotas públicas

| Rota | Métodos | Contrato |
| --- | --- | --- |
| `/` | GET | Landing page renderizada no servidor com oferta, planos públicos e configurações. |
| `/encontrado/[token]` | GET | Página pública de identificação do pet. Token inválido → 404. Sempre `noindex`, sem coordenadas e sem contato não autorizado. |
| `/tag/[token]` | GET | Resolve a tag física. Se vinculada, redireciona para `/encontrado/[recoveryToken]`; se neutra/bloqueada, mostra página sem dados pessoais. |
| `/api/health` | GET | `{ ok, time, latencyMs, database, reminders: { lastRunAt, lastRunOk, stale } }`. Sem contagens de contas nem mensagem de erro interna. |
| `/api/public/pets/[token]/sightings` | POST | Registra a abertura do QR/link. Corpo: `{ eventKey: string (8–64, [A-Za-z0-9_-]), source?: "link"\|"qr"\|"nfc" }`. Retorna o `sightingId`/token de compartilhamento quando aplicável. Crawlers/prefetch → 204. Limite por IP. |
| `/api/public/pets/[token]/sightings/[sightingId]/location` | POST | Compartilha localização voluntariamente. Corpo: `{ shareToken: uuid, latitude?, longitude?, accuracy?, note? }`, com validação geográfica e exigência de ação explícita. Não aceita coordenadas e ponto de referência ao mesmo tempo. |
| `/manifest.json`, `/sw.js`, `/offline.html` | GET | Arquivos estáticos do PWA. |
| `/robots.txt`, `/sitemap.xml` | GET | Gerados dinamicamente com a URL pública configurada. |

## Autenticação

| Rota | Métodos | Contrato |
| --- | --- | --- |
| `/api/auth/register` | POST | Inicia o cadastro gratuito. Corpo: `{ email, website? (honeypot, máx. 0), referralCode?, utmSource?, utmMedium?, utmCampaign?, utmContent?, utmTerm? }`. Resposta `202 { ok, verificationRequired, email, delivery, devCode? }` (código só em desenvolvimento sem Resend). `404` se o cadastro gratuito estiver desabilitado. |
| `/api/auth/email-code` | POST | Reenvia código. Corpo: `{ email, purpose: "activation"\|"recovery" }`. `202 { ok: true }`; `503` sem provedor. |
| `/api/auth/verify-email` | POST | Conclui o cadastro. Corpo: `{ email, code, nome, password, acceptedTerms: true, referralCode?, utm* }`. Define a sessão. |
| `/api/auth/login` | POST | Entra na conta. Corpo: `{ email, accessCode, password?, acceptedTerms? }`. Define a sessão. Mensagem genérica em credenciais inválidas. |
| `/api/auth/reset-password` | POST | Redefine a senha. Corpo: `{ email, code, password, acceptedTerms: true }`. |
| `/api/auth/logout` | POST | Encerra a sessão atual e limpa o cookie. |
| `/api/auth/me` | GET | `{ user: { id, email, nome, createdAt, membership, termsAcceptedAt, termsVersion } }` ou `401 { user: null }`. |

## Conta e preferências do tutor

| Rota | Métodos | Contrato |
| --- | --- | --- |
| `/api/account` | GET, DELETE | GET: `{ hasPassword, renewalUrl, membership, termsAcceptedAt, termsVersion }`. DELETE: `{ currentPassword }`; exige senha pessoal e remove a conta. |
| `/api/account/password` | PATCH | `{ currentPassword, newPassword }` (com senha) ou `{ setupCode, newPassword }` (primeiro acesso). |
| `/api/account/profile` | PATCH | `{ nome }` (1–120 caracteres). Atualiza o nome do titular. A troca de e-mail não é feita por aqui. |
| `/api/account/plan` | GET | Plano atual, origem, validade, limites, catálogo público, assinatura (com plano agendado, quando houver) e histórico resumido. `404` se o catálogo estiver desabilitado. |
| `/api/billing/checkout` | POST | Sessão obrigatória (`allowRestricted`, inclusive assinatura vencida; conta suspensa retorna `403`). `{ planId, interval: "month"\|"year", referralCode? }`. Cria uma `BillingIntent` e uma assinatura `pending` (`payer_email` da sessão, `external_reference` = intenção) no Mercado Pago; devolve `{ checkoutUrl, provider }` com o `init_point` dinâmico. Intenção pendente equivalente reutilizada em até 24h; assinatura vigente retorna `409`. Sem `referralCode`, usa a indicação pendente do cadastro pela URL. Sem Mercado Pago configurado ou sem URL pública HTTPS válida em produção, responde `503`; sem `FREEMIUM_PREVIEW_ENABLED=true`, responde `404`. Falha do provedor responde `502` com código de suporte. |
| `/api/account/plan-change` | POST | Sessão obrigatória (`allowRestricted`; conta suspensa `403`). `{ targetPlanId }` para quem já tem assinatura vigente. Entre pagos, mantém periodicidade, altera o valor no Mercado Pago e agenda o plano para a próxima renovação; para o plano padrão, cancela as cobranças futuras mantendo o acesso até `paidUntil`. Sem assinatura vigente, retorna `409` (usar o checkout). |
| `/api/referrals` | GET | Código pessoal de indicação (`NP-XXXXXX`), contagens e `linked` (código de tutor ou parceiro já vinculado à conta, permanente). |
| `/api/account/referral-link` | POST | `{ code }`. Conclui o vínculo permanente do código informado (tutor ou parceiro). Código divergente do já vinculado retorna `409`; autoindicação/código inválido retorna `400`. |
| `/api/account/export` | GET | Exportação LGPD em JSON (cadastro, pets/tutores, saúde, assinatura, termos, WhatsApp, preferências, avisos, tags, benefícios, atribuição e sessões). Limite 3/h. |
| `/api/account/sessions` | GET, DELETE | GET: sessões ativas com indicação da atual. DELETE: revoga todas e cria uma nova sessão. |
| `/api/account/terms` | POST | Registra o aceite da versão atual dos termos para a conta autenticada. |
| `/api/account/whatsapp` | GET, POST, DELETE | GET: telefone mascarado e datas de opt-in/out. POST: `{ phone, consent: true }`. DELETE: remove telefone e registra opt-out. |
| `/api/account/tags` | GET, POST | GET: tags do titular. POST: `{ code, petId }` ativa/víncula uma tag ao pet do próprio usuário. |
| `/api/account/tags/[id]` | PATCH | `{ action: "unlink"\|"block"\|"relink"\|"request_replacement", petId?, reason? }`, sempre conferindo a titularidade. `relink` exige pet do próprio usuário. |
| `/api/benefits` | GET | Lista benefícios ativos com filtros `city` e `category`, sem dados internos do parceiro. |
| `/api/benefits/[id]/redeem` | POST | Resgata o benefício para o titular autenticado, respeitando plano elegível, estoque, vigência e limite por usuário. |
| `/api/notification-preferences` | GET, PATCH | Preferências por categoria/canal e catálogo. PATCH: `{ preferences: [{ category, channel, enabled }] }` (máx. 30). |
| `/api/notifications` | GET, PATCH | GET: caixa interna (30 itens) e contagem de não lidos. PATCH: `{ id }` ou `{ all: true }`. |
| `/api/checklist` | GET, POST | GET: `{ progress: { itemKey: boolean } }`. POST: `{ itemKey, completed }`. |
| `/api/favorites` | GET, POST | GET: slugs favoritos. POST: `{ recipeSlug }` de uma receita existente. |
| `/api/push/subscribe` | GET, POST, DELETE | GET: chave pública VAPID. POST: inscrição `{ endpoint, keys: { p256dh, auth } }` (409 se o endpoint pertencer a outra conta). DELETE: remove a inscrição. |
| `/api/push/test` | POST | Envia um push de teste para as inscrições do titular. |
| `/api/cep` | GET | `?cep=00000000`; consulta o CEP e devolve o endereço. Exige sessão. |

## Pets, saúde e identificação

Todas as rotas conferem que o pet pertence ao usuário autenticado.

| Rota | Métodos | Contrato |
| --- | --- | --- |
| `/api/pets` | GET, POST | GET: lista os pets do titular com tutores, ficha, vacinas e pesos. POST: cadastro validado por `createPetSchema` + `tutors?`; aplica limite do plano. |
| `/api/pets/[id]` | PATCH, DELETE | Atualiza/exclui o pet, com validação de formulário, tutores e cota. DELETE remove anexos do disco. |
| `/api/pets/[id]/emergency` | PUT | Salva a ficha de emergência (veterinário, microchip, tipo sanguíneo, alergias, plano). |
| `/api/pets/[id]/lost` | PUT | Ativa/desativa o modo perdido, mensagem, última localização e preferências de aviso. |
| `/api/pets/[id]/recovery` | GET, PUT | GET: token e controles de compartilhamento. PUT: `{ enabled, shareAddress, shareContact?, shareEmergency?, shareVaccines?, shareNotes? }`; cria/invalida o `recoveryToken`. Contato exige telefone compartilhável. |
| `/api/pets/[id]/sighting-preferences` | PUT | Preferências de notificação de abertura/localização/modo perdido. |
| `/api/pets/[id]/sightings` | GET | Lista avistamentos do pet (titular). |
| `/api/pets/[id]/sightings/[sightingId]` | PATCH, DELETE | Atualiza status/observação ou exclui um avistamento do pet. |
| `/api/pets/[id]/vaccinations` | GET, POST | Lista/cria vacinas do pet. |
| `/api/pets/[id]/vaccinations/[vaccinationId]` | PATCH, DELETE | Atualiza/exclui a vacina; o anexo é removido junto quando existir. |
| `/api/pets/[id]/vaccinations/[vaccinationId]/attachment` | POST, GET, DELETE | POST: `multipart/form-data` com campo `file` (PDF/JPG/PNG/WebP, 5 MB). GET: baixa o anexo privado. DELETE: remove. Exige `pet.documents` e cota do plano. |
| `/api/pets/[id]/weights` | GET, POST | Histórico/criação de peso. |
| `/api/pets/[id]/weights/[weightId]` | DELETE | Remove uma pesagem do pet. |

## Lembretes

| Rota | Métodos | Contrato |
| --- | --- | --- |
| `/api/reminders` | GET, POST | GET: lembretes do titular, filtros opcionais `petId`/`category`. POST: cria lembrete (título, categoria, datas, recorrência, aviso). |
| `/api/reminders/[id]` | PATCH, DELETE | Atualiza/conclui ou exclui, conferindo o pet do titular. |
| `/api/reminders/[id]/ics` | GET | Gera o arquivo `.ics` do lembrete para importação no calendário. |
| `/api/reminders/summary` | GET | Contagens de pendentes, atrasados, hoje, próximos 7 dias, pets totais e perdidos. |

## Administração

Toda rota administrativa exige sessão administrativa válida; a permissão indicada é a exigida por `getAdminSession(...)`. Operações de escrita/exportação podem exigir reautenticação recente. Ações sensíveis são registradas em `AdminAuditLog`.

| Rota | Métodos | Permissão | Contrato |
| --- | --- | --- | --- |
| `/api/admin/session` | POST, DELETE | pública (login) / sessão | POST: `{ email, password, factor? }`; fluxo de MFA/registro. DELETE: logout. |
| `/api/admin/security` | GET, POST | identidade; POST de gestão exige `security.write` | GET: estado de segurança da própria identidade e catálogo de papéis. POST: TOTP, códigos de recuperação, troca de senha, criação/edição de admins e revogação de sessões. Ações de gestão exigem reautenticação recente, justificativa e são auditadas. |
| `/api/admin/overview` | GET | `overview.read` | Indicadores gerais do painel. |
| `/api/admin/metrics` | GET | `metrics.read` | Métricas por período (America/Sao_Paulo). |
| `/api/admin/users` | GET, POST | `users.read`, `users.write` | Lista/cria ou concede acesso a usuários; filtros e paginação. |
| `/api/admin/users/[id]` | GET, POST, PATCH, DELETE | `users.read`, `users.write` | Detalhe, ações de acesso/suspensão, encerramento de sessões e exclusão assistida, com justificativa. |
| `/api/admin/users/[id]/grants` | GET, POST | `users.read`, `users.write` | Concessões de plano com validade. |
| `/api/admin/users/export` | GET | `users.export` | Exportação CSV auditada. |
| `/api/admin/pets` | GET | `pets.read` | Consulta minimizada de pets. |
| `/api/admin/billing` | GET | `billing.read` | Lista de assinaturas/eventos. |
| `/api/admin/billing/[id]` | GET, PATCH, DELETE | `billing.read`, `billing.write` | Detalhe e ajustes administrativos auditados. |
| `/api/admin/billing/export` | GET | `billing.export` | Exportação CSV auditada. |
| `/api/admin/finance` | GET | `finance.read` / `finance.export` | Recorrência contratada (MRR/ARR conhecidos), não caixa recebido. `?format=csv` exporta. |
| `/api/admin/tags` | GET, POST | `tags.read`, `tags.write` | Lista/cria lotes de tags. |
| `/api/admin/tags/[id]` | PATCH | `tags.write` | Muda status, vincula/transfere ou substitui com motivo e auditoria. |
| `/api/admin/tags/[id]/qr` | GET | `tags.read` | SVG do QR Code da tag com a URL pública configurada. |
| `/api/admin/tags/export` | GET | `tags.read` | CSV de tags (sem códigos de ativação). |
| `/api/admin/products` | GET, POST | `products.read`, `products.write` | Catálogo de produtos. |
| `/api/admin/products/[id]` | PATCH | `products.write` | Edita o produto. |
| `/api/admin/partners` | GET, POST | `partners.read`, `partners.write` | Lista/cria parceiros. |
| `/api/admin/partners/[id]` | PATCH | `partners.write` | Edita o parceiro. |
| `/api/admin/partners/[id]/report` | GET | `partners.read` | Relatório agregado: leads, campanhas, resgates, benefícios e tags; sem PII. |
| `/api/admin/benefits` | GET, POST | `benefits.read`, `benefits.write` | Lista/cria benefícios. |
| `/api/admin/benefits/[id]` | PATCH | `benefits.write` | Edita o benefício. |
| `/api/admin/campaigns` | GET, POST, PATCH | `affiliates.read`, `affiliates.write` | Lista/cria/edita campanhas UTM (com parceiro opcional). |
| `/api/admin/attribution` | GET | `affiliates.read` | Contagens agregadas de aquisição, ativações, assinaturas, tags e resgates. |
| `/api/admin/affiliates` | GET | `affiliates.read` | Visão do programa: parceiros (com responsável), atribuições e comissões recentes; totais agregados. |
| `/api/admin/affiliates/users` | GET | `affiliates.read` | Busca curta de contas (`?q=`) para responsável do parceiro e correção de vínculo. |
| `/api/admin/affiliates/commissions/[id]` | PATCH | `affiliates.write` | Atualiza o repasse da comissão (`pending`, `paid` ou `reversed`, com observação opcional) e registra auditoria. |
| `/api/admin/affiliates/referral-link` | POST | `affiliates.write` | `{ userId, code, reason }`. Corrige o vínculo de indicação do tutor com auditoria; indicação já recompensada retorna `409`. |
| `/api/admin/notifications` | GET, POST | `communication.read`, `communication.write` | Central com filtros e reprocessamento de falhas (auditado). |
| `/api/admin/notifications/send` | POST | `communication.write` | Envio em massa para opt-in de marketing ou até 50 contas, com confirmação literal `ENVIAR`; sem WhatsApp em massa. |
| `/api/admin/email-templates` | GET, PUT | `communication.read`, `communication.write` | Lista/edita/ativa/restaura modelos e valida variáveis. |
| `/api/admin/email-templates/test` | POST | `communication.write` | `{ key, to? }`; envia um teste para o e-mail do admin. |
| `/api/admin/email-test` | POST | `communication.write` | Teste rápido de configuração de e-mail. |
| `/api/admin/reminders/run` | POST | `communication.write` | Executa manualmente a rotina de lembretes. |
| `/api/admin/retention/run` | POST | `communication.write` | Executa manualmente a rotina de retenção. |
| `/api/admin/integrations` | GET | `integrations.read` | Presença/estado das integrações configuradas, sem revelar segredos. |
| `/api/admin/integrations/credentials` | GET, PUT | `integrations.read`, `integrations.write` | GET: estado das credenciais (configurado, origem, data/autor), nunca o valor. PUT: `{ values: { chave: valor } }`; grava cifrado em `IntegrationCredential`. String vazia remove o valor do painel e volta ao ambiente. |
| `/api/admin/integrations/push` | GET, PUT | `integrations.read`, `integrations.write` | GET: chave pública e assunto VAPID do painel, origem de cada valor, assunto efetivo e presença da chave privada no ambiente. PUT: `{ vapidPublicKey, vapidSubject }`; grava em `LegalSettings` e registra auditoria. A chave privada nunca é aceita nem devolvida. |
| `/api/admin/monitoring` | GET | `monitoring.read` | Saúde do banco, execuções, inventário de backups e menor espaço livre em disco. |
| `/api/admin/legal` | GET, PUT | `legal.read`, `legal.write` | Lê/atualiza `LegalSettings` (dados cadastrais, oferta, URLs, retenção, orçamento e contato). A configuração de Web Push é editada em `/api/admin/integrations/push`. Segredos não são aceitos. |
| `/api/admin/audit` | GET | `audit.read` | Consulta da auditoria administrativa com filtros. |

## Cron

| Rota | Métodos | Autenticação | Contrato |
| --- | --- | --- | --- |
| `/api/cron/check-reminders` | GET, POST | `Authorization: Bearer <CRON_SECRET>` ou `x-cron-secret` | Verifica lembretes vencidos e envia avisos pelos canais configurados. Registra `ReminderRun`. |
| `/api/cron/retention` | GET, POST | idem | Executa a rotina de retenção não manipulativa (máx. 1 lembrete por conta/mês). |
| `/api/cron/prune` | GET, POST | idem | Expurga dados vencidos e anexos órfãos; devolve contagens por tipo. |

O segredo não é aceito na URL. A comparação é timing-safe (`src/lib/cron-auth.ts`).

## Webhook

| Rota | Métodos | Autenticação | Contrato |
| --- | --- | --- | --- |
| `/api/webhooks/mercadopago` | POST | `x-signature` + `x-request-id` validados por HMAC-SHA256 com o secret de Webhooks | Recebe notificações de Assinaturas/Pagamentos (máx. 64 KB), reconsulta o recurso na API, sincroniza a assinatura, recompensa indicações no pagamento aprovado e as revoga no estorno. |

Não redirecione webhooks de forma indiscriminada ao trocar de domínio: atualize a URL no provedor.

## Mapeamento das rotas de referência (§66)

| Referência do TASK | Rota existente equivalente |
| --- | --- |
| `/api/public/plans` | Sem API: planos públicos são lidos no servidor por `getPublicPlans()` nas páginas. |
| `/api/public/site` | Sem API: configurações públicas via `getLegalSettings()` em Server Components. |
| `/api/public/partners` | Sem API pública: dados de parceiros só no painel; benefícios ativos em `GET /api/benefits`. |
| `/api/public/tags/[token]` | Página pública `GET /tag/[token]`. |
| `/api/auth/verify` | `POST /api/auth/verify-email`. |
| `/api/auth/recovery` | `POST /api/auth/email-code` (`purpose=recovery`) + `POST /api/auth/reset-password`. |
| `/api/account/subscription` | `GET /api/account/plan`. |
| `/api/account/preferences` | `GET/PATCH /api/notification-preferences`. |
| `/api/tags`, `/api/tags/activate` | `GET/POST /api/account/tags`. |
| `/api/benefits/redeem` | `POST /api/benefits/[id]/redeem`. |
| `/api/support` | Não implementado (sem canal de chamados). |
| `/api/admin/dashboard` | `GET /api/admin/overview`. |
| `/api/admin/analytics` | `GET /api/admin/metrics`. |
| `/api/admin/subscriptions` | `GET /api/admin/billing`. |
| `/api/admin/tag-batches` | `GET/POST /api/admin/tags`. |
| `/api/admin/settings` | `GET/PUT /api/admin/legal`. |
| `/api/admin/orders` | Não implementado (sem checkout/pedidos). |
| `/api/admin/content` | Não implementado (conteúdo estático em `src/data`). |
| `/api/admin/support` | Não implementado (sem chamados). |
| `/api/admin/plans` | Sem API: alterações de plano usam Server Actions em `src/app/admin/planos/actions.ts` com `plans.write`. |

## Rotas e fluxos ainda não implementados

- Checkout, pedidos, estoque e logística (`Order`, `OrderItem`, `ProductVariant`, `InventoryMovement`).
- Central de chamados (`SupportTicket`, `SupportMessage`).
- CMS de conteúdo (`Content`, `ContentCategory`).
- Analytics first-party de eventos e funis dedicados.
- Área autenticada do parceiro (`/parceiro` permanece desabilitada).
- Troca de e-mail com verificação do novo endereço.

Essas lacunas estão registradas no [modelo de dados](DATA-MODEL.md) e no [controle de implementação](IMPLEMENTATION-STATUS.md). Não há contrato publicado para fluxos inexistentes.
