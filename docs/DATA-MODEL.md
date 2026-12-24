# Modelo de dados

Este documento descreve o esquema Prisma do Clube Nó Pet 2.0: fontes de verdade, relações, índices, regras de exclusão e responsabilidades. A fonte executável é [`prisma/schema.prisma`](../prisma/schema.prisma); as migrações SQL versionadas ficam em [`prisma/migrations`](../prisma/migrations).

## Convenções

- **Banco:** SQLite (`DATABASE_URL=file:...`). O cliente Prisma é gerado em `src/generated/prisma` e não é versionado.
- **Identificadores:** `cuid()` por padrão; tabelas alimentadas por provedores (`BillingSubscription`, `BillingEvent`, `AccountEmailCode`, `AdminSession`, `RateLimitBucket`, `SchemaMigration`) usam IDs próprios ou chave natural.
- **Datas:** `DateTime` do Prisma. Datas de calendário (vacina, peso, lembrete) são `String` no formato `AAAA-MM-DD` porque são dados do tutor, não instantes.
- **Enums:** representados por `String` com os valores documentados em comentário no schema. A validação fica nas bibliotecas de domínio (`src/lib/*-schemas.ts`) e no Zod das rotas.
- **JSON:** `metadata`/`snapshot` são gravados como texto serializado e nunca devem conter segredos, tokens ou PII desnecessária.
- **Migrações:** `npm run db:migrate -- <id>` aplica uma migração versionada com backup e verificação; `npm run db:push` sincroniza um banco de desenvolvimento. Em banco com dados importantes, faça backup antes.

## Regras de exclusão

| Regra | Onde se aplica | Motivo |
| --- | --- | --- |
| `Cascade` | Dados cujo titular é a conta ou o pet: pets, tutores, vacinas, pesos, lembretes, sessões, preferências, avisos, logs de notificação, inscrições push, tags do usuário, leads do usuário, resgates de benefício, sessões administrativas e códigos de recuperação. | Exclusão de conta/pet deve remover os dados pessoais associados. |
| `SetNull` | Referências históricas/operacionais: `PetTutor.user`, `Tag.owner`, `Tag.pet`, `TagBatch.partner`, `Campaign.partner`, `AcquisitionLead.user/campaign/partner`, `BillingSubscription.plan`. | Preservar o registro histórico sem manter vínculo com dado excluído. |
| Sem FK | `BillingSubscription`/`BillingEvent` (dados de cobrança), `AdminAuditLog` (guarda `adminEmail` como texto), `LegalSettings` (registro único). | Obrigação legal/auditoria não pode depender da existência da conta nem ser apagada em cascata. |
| Exclusão pela aplicação | Arquivos de anexos de vacina em disco. | O banco remove a linha em cascata, mas o arquivo precisa ser apagado por `deleteVaccinationFiles` antes/depois da exclusão. |

**Exclusão de conta:** remove o `User` e, por cascata, pets e dados pessoais. Registros de cobrança permanecem para obrigação legal e fiscal, com o e-mail da compra quando existir. `AcquisitionLead.user` vira `NULL` e a origem agregada permanece sem PII. Anexos de vacina são apagados do disco pela rota de exclusão.

**Exclusão de pet:** remove tutores, ficha de emergência, vacinas, pesos, lembretes e avistamentos. Tags vinculadas têm `petId` e `ownerUserId` anulados, preservando o histórico do produto físico.

**Parceiros e benefícios:** parceiros devem ser arquivados (`status=archived`) em vez de excluídos quando tiverem histórico. A exclusão física de um parceiro remove benefícios e resgates em cascata.

## Domínios

### Conta, autenticação e sessão

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `User` | Titular da conta: e-mail único, nome, código de acesso, hash de senha, versão de sessão, termos aceitos, verificação de e-mail, `legacyMember`, consentimento de WhatsApp. | 1:N com pets, tutores, sessões, preferências, avisos, logs, inscrições push, tags, resgates, leads e concessões. `email` único. | Cascata a partir da conta. |
| `UserSession` | Sessões ativas do tutor (agente, criação, último uso, expiração, revogação). | `userId` → `User` (Cascade); índice `userId`. | Cascade; expurgo por retenção. |
| `AccountEmailCode` | Códigos de e-mail de ativação/recuperação: nonce HMAC, janela, tentativas, consumo, vínculo opcional com conta/versão de sessão. Sem FK. | Chave primária própria. | Expurgo por expiração. |
| `RateLimitBucket` | Contadores de limite de tentativas compartilhados. A chave é hash SHA-256 (nunca e-mail/IP em texto claro). | Índice `resetAt`. | Expurgo de linhas expiradas. |
| `PushSubscription` | Inscrição Web Push por dispositivo: endpoint único, chaves públicas. | `userId` → `User` (Cascade); `endpoint` único; índice `userId`. | Cascade; endpoint inválido removido no envio. |

### Pet e saúde

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `Pet` | Cadastro do pet, endereço opcional, token público de recuperação (`recoveryToken` único), controles de compartilhamento (`recoveryShare*`), modo perdido, última localização conhecida e preferências de avistamento. | `userId` → `User` (Cascade); índice `userId`; 1:N com lembretes, tutores, vacinas, pesos, avistamentos e tags; 1:1 com ficha de emergência. | Cascade pela conta. |
| `PetTutor` | Tutores e cuidadores do pet: nome, telefone, e-mail, papel, principal e `shareContact` (opt-in, padrão falso). | `petId` → `Pet` (Cascade); `userId` → `User` (SetNull); índices `petId`, `userId`. | Cascade pelo pet; usuário anulado se a conta sair. |
| `PetEmergencyInfo` | Ficha de emergência 1:1: veterinário, microchip, tipo sanguíneo, alergias, plano. | `petId` único → `Pet` (Cascade). | Cascade pelo pet. |
| `Vaccination` | Vacinas: nome, data, próxima dose, veterinário, observações e nome do anexo privado. | `petId` → `Pet` (Cascade); índice `petId`. | Cascade; arquivo removido pela aplicação. |
| `WeightEntry` | Histórico de peso por data. | `petId` → `Pet` (Cascade); índice `petId`. | Cascade. |
| `HealthReminder` | Lembretes de saúde com próxima data, recorrência, série e estado de notificação. | `petId` → `Pet` (Cascade); índices `petId`, `seriesId`. | Cascade. |
| `PetSighting` | Aberturas e avistamentos do QR Code: token de compartilhamento único, dedupe, coordenadas opcionais, precisão, status, nota e horários. | `petId` → `Pet` (Cascade); `shareToken` único; índices `(petId, createdAt)`, `(petId, status)`, `dedupeKey`. | Cascade; expurgo por retenção de avistamentos. |
| `ChecklistProgress` | Progresso do checklist do tutor por item. | `userId` → `User` (Cascade); único `(userId, itemKey)`. | Cascade. |
| `FavoriteRecipe` | Receitas favoritas por slug. | `userId` → `User` (Cascade); único `(userId, recipeSlug)`. | Cascade. |

### Comercial e assinaturas

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `Plan` | Catálogo de planos: slug único, status, visibilidade, limites de pets/tutores/armazenamento e versão. | 1:N com `PlanPrice`, `PlanFeature`, `BillingSubscription` e `PlanGrant`; índice `(status, sortOrder)`. | Não excluir se houver assinaturas; arquivar. |
| `PlanPrice` | Preço por intervalo, promoção, link de checkout e mapeamento do provedor (`providerProductId`, `providerOfferCode`). | `planId` → `Plan` (Cascade); índices `(planId, interval, active)` e `(provider, providerProductId, providerOfferCode)`. | Cascade pelo plano. |
| `PlanFeature` | Permissões e limites por plano (`featureKey` + `enabled` + `limitValue`). O catálogo de chaves fica em `src/lib/features.ts`. | `planId` → `Plan` (Cascade); único `(planId, featureKey)`. | Cascade. |
| `PlanGrant` | Concessão promocional/administrativa de plano com validade, motivo e autor. | `userId` → `User` (Cascade); `planId` → `Plan` (Cascade); índices `(userId, expiresAt)`, `planId`. | Cascade. |
| `BillingSubscription` | Assinatura vinda do provedor: status, período pago, produto externo, snapshot contratado (nome, intervalo, preço) e plano agendado da próxima renovação (`pendingPlanId`, intervalo, preço e data efetiva) em upgrade/downgrade entre pagos ou retorno ao Essencial. | `planId`/`pendingPlanId` → `Plan` (SetNull); índices `email`, `planId`, `pendingPlanId`, `(provider, externalProductId)`. Sem FK para `User` (a compra pode anteceder a conta). | Preservar por obrigação legal. |
| `BillingEvent` | Histórico de eventos do provedor por assinatura. | `subscriptionId` textual; índice `(subscriptionId, receivedAt)`. | Preservar por obrigação legal; expurgo após 5 anos. |
| `IntegrationCredential` | Credenciais de integração editáveis pelo painel: `key` estável e `value` cifrado (AES-256-GCM). Nunca é devolvido por API. | `key` é a chave primária; `updatedBy` registra o autor. | Remover ao desativar a integração; sem PII. |
| `BillingIntent` | Intenção de checkout anterior ao redirecionamento: usuário, plano, período, código de indicação, provedor e id externo da assinatura. Enviada como `external_reference`. | `userId` → `User` (Cascade); `planId` → `Plan` (Cascade); índices `(userId, createdAt)`, `(provider, externalId)`. | Cascade; 1:1 opcional com `Referral`. |
| `ReferralCode` | Código pessoal de indicação (`NP-XXXXXX`), um por tutor, ativo/inativo. | `userId` único → `User` (Cascade); `code` único; 1:N com `Referral`. | Cascade pela conta. |
| `Referral` | Indicação entre tutores: código, indicador, indicado, intenção, pagamento e status (`pending` no cadastro pela URL compartilhada, `qualified`/`rewarded` após o pagamento aprovado, `reversed` no estorno). | `codeId` → `ReferralCode` (Cascade); `referrerId`/`referredUserId` → `User` (Cascade); `referredUserId` e `intentId` únicos; índices `(referrerId, status)`, `paymentId`. | Cascade; preservar enquanto houver obrigação legal? Expurgar com a conta. |
| `ReferralReward` | Concessão de plano (30 dias) gerada por indicação para cada parte, com vínculo ao `PlanGrant` e revogação. | `referralId` → `Referral` (Cascade); `userId` → `User` (Cascade); `planGrantId` único → `PlanGrant` (SetNull); índice `(userId, revokedAt)`. | Cascade; `PlanGrant` preservado por `SetNull`. |

### Tags

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `TagBatch` | Lote de fabricação de tags: nome, tipo, notas, autor, parceiro opcional. | `partnerId` → `Partner` (SetNull); índices `createdAt`, `partnerId`. | Preservar histórico; arquivar. |
| `Tag` | Tag física/digital: token público único, hash do código de ativação, status do ciclo de vida, vínculo com pet e titular, datas de ativação/bloqueio. | `batchId` → `TagBatch` (SetNull); `petId` → `Pet` (SetNull); `ownerUserId` → `User` (SetNull); índices `(batchId, status)`, `ownerUserId`, `petId`, `(status, createdAt)`. | Preservar o token físico; nunca reutilizar. |
| `TagEvent` | Trilha do ciclo de vida: tipo, ator (admin/user/system), resumo e metadados sem PII (inclui atribuição first-touch na ativação). | `tagId` → `Tag` (Cascade); índices `(tagId, createdAt)`, `(type, createdAt)`. | Cascade; expurgo após 2 anos. |

### Parceiros, benefícios e aquisição

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `Partner` | Parceiro comercial: dados públicos, contato, status, código de indicação único, categoria textual e conta responsável (`ownerUserId` único, quem acessa a área de afiliado). | 1:N com benefícios, lotes, resgates, campanhas, leads e comissões; índices `(status, city)`, `category`. | Arquivar quando houver histórico. |
| `PartnerCommission` | Crédito do parceiro pela primeira cobrança aprovada de indicado: valor e percentual em snapshot, status (`pending`/`paid`/`reversed`) e pagamento de origem. | `partnerId` → `Partner` (Cascade); `userId` → `User` (SetNull); `paymentId` único; índice `(partnerId, status)`. | Preservar como registro financeiro; estorno marca `reversed`. |
| `Benefit` | Benefício de parceiro: tipo, desconto, regras, planos elegíveis, vigência, estoque e limite por usuário. | `partnerId` → `Partner` (Cascade); índices `(partnerId, status)`, `(status, startsAt, endsAt)`. | Cascade pelo parceiro; arquivar em uso normal. |
| `BenefitRedemption` | Resgate com código único, status e data. | `benefitId`, `partnerId`, `userId` (Cascade); índices por usuário, benefício e parceiro. | Cascade; expurgo após 5 anos. |
| `Campaign` | Campanha/afiliado: nome, slug único, tipo, origem/mídia, status e parceiro opcional. | `partnerId` → `Partner` (SetNull); índice `(status, kind)`. | SetNull no parceiro; arquivar. |
| `AcquisitionLead` | Atribuição first-touch: origem, mídia, código, caminho de entrada, data, campanha/parceiro/usuário opcionais e metadados sanitizados. | `userId` (SetNull), `campaignId` (SetNull), `partnerId` (SetNull); índices por parceiro, campanha e origem com data. | SetNull; expurgo por retenção de atribuição. |

### Comunicação

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `NotificationPreference` | Preferência por categoria/canal, com origem (`user/default/migration`). Segurança não pode ser desativada. | `userId` → `User` (Cascade); único `(userId, category, channel)`; índices `userId`, `(category, channel, enabled)`. | Cascade. |
| `Notification` | Caixa interna do tutor: categoria, tipo, título, corpo, URL, leitura e expiração. | `userId` → `User` (Cascade); índices `(userId, readAt, createdAt)`, `(userId, category, createdAt)`, `createdAt`. | Cascade; expurgo após 180 dias. |
| `NotificationLog` | Histórico por tentativa/canal: status, provedor, destinatário mascarado, tentativas, erro, custo e chave de idempotência. | `userId` → `User` (Cascade); `idempotencyKey` único; índices por usuário, canal/status, categoria e status. | Cascade; expurgo após 365 dias. |
| `EmailTemplate` | Modelo de e-mail em texto simples editável no painel, com categoria e estado ativo. | Chave primária textual (`key`); índice `(category, active)`. | Sem FK; manter padrões no código e no banco. |

### Administração

| Modelo | Responsabilidade | Relações e índices | Exclusão |
| --- | --- | --- | --- |
| `AdminUser` | Identidade administrativa individual: e-mail único, nome, hash de senha, papel, estado, segredo TOTP e último contador. | 1:N com sessões e códigos de recuperação. | Desativar (`active=false`) em vez de excluir. |
| `AdminSession` | Sessão administrativa com MFA verificado, autenticação recente, expiração e revogação. | `userId` → `AdminUser` (Cascade); índice `(userId, expiresAt)`. | Cascade; expurgo. |
| `AdminRecoveryCode` | Códigos de recuperação de uso único (hash). | `userId` → `AdminUser` (Cascade); `codeHash` único. | Cascade; usados expurgados após 180 dias. |
| `AdminAuditLog` | Auditoria de ações administrativas: e-mail do autor, ação, alvo, resumo e data. | Índices `createdAt`, `(targetType, targetId)`. Sem FK. | Preservar 180 dias (expurgo). |
| `ReminderRun` | Execução da rotina de lembretes: gatilho, período, contadores, sucesso e erro. | Índice `startedAt`. | Expurgo após 90 dias. |

### Configuração e infraestrutura

| Modelo | Responsabilidade | Observações |
| --- | --- | --- |
| `LegalSettings` | Registro único (`id=default`) com dados da empresa, oferta, URLs, retenção, orçamento de WhatsApp, chaves VAPID públicas e contato de alerta. A chave pública e o assunto VAPID são editados em **Admin → Integrações → Web Push**. | Segredos (`JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PASSWORD`, `CRON_SECRET`) nunca são gravados aqui. |
| `RateLimitBucket` | Contadores de tentativas compartilhados e persistentes. | Chave com hash SHA-256. |
| `SchemaMigration` | Registro das migrações aplicadas pelo executor versionado. | Não confundir com `_prisma_migrations`; o projeto usa o executor próprio em `scripts/apply-migration.ts`. |

## Entidades avaliadas e não criadas (Fase 9, §65)

| Entidade sugerida | Decisão | Justificativa |
| --- | --- | --- |
| `Feature` | Não criar tabela | O catálogo de chaves fica em `src/lib/features.ts`; `PlanFeature.featureKey` referencia a chave. Uma tabela só seria útil com conteúdo editável pelo painel. |
| `UserSubscription` | Representado por `BillingSubscription` + `PlanGrant` | A assinatura do provedor e a concessão administrativa têm origens e ciclos diferentes; unificá-las criaria duplicidade de verdade. |
| `SubscriptionHistory` | Representado por `BillingEvent` + snapshots em `BillingSubscription` | O snapshot preserva a condição contratada e o evento preserva o histórico. |
| `BillingProductMapping` | Representado por `PlanPrice.providerProductId`/`providerOfferCode` | Um preço de plano mapeia o produto e a oferta do provedor; não há outra tabela de mapeamento. |
| `TagActivation`, `TagAssignment` | Representado por `Tag.status`, `activatedAt`, `linkedAt`, `ownerUserId`, `petId` + `TagEvent` | O estado atual fica na tag; o histórico fica no evento. Tabelas separadas duplicariam a mesma verdade. |
| `ProductVariant`, `InventoryMovement`, `Order`, `OrderItem` | Não criar | Não há checkout, estoque ou logística implementados; `Product` é apenas catálogo. Criar tabelas sem fluxo geraria dados mortos. |
| `PartnerCategory` | Representado por `Partner.category` (texto) | Categorias ainda são poucas e livres; normalizar só quando houver gestão de categorias no painel. |
| `PartnerBenefit` | Representado por `Benefit` | Já é o benefício do parceiro, com `partnerId`. |
| `Referral` | Representado por `Partner.referralCode` + `Campaign` + `AcquisitionLead` | O código de indicação e a atribuição first-touch já são registrados sem tabela redundante. |
| `AnalyticsEvent`, `AcquisitionAttribution` | Parcialmente representado por `AcquisitionLead`, `TagEvent.metadata` e `NotificationLog` | Não há analytics first-party; instrumentar eventos artificiais violaria a regra de não criar dados fictícios. |
| `Content`, `ContentCategory` | Não criar | O conteúdo editorial é estático em `src/data` e componentes; um CMS exigiria fluxo de edição e publicação. |
| `SupportTicket`, `SupportMessage` | Não criar | O papel administrativo “suporte” existe, mas não há canal de chamados implementado; criar tabelas sem tela/fluxo seria prematuro. |
| `AdminRole`, `AdminPermission` | Representado em código por `src/lib/admin-permissions.ts` | Papéis e permissões são um conjunto fechado, versionado com o código; `AdminUser.role` guarda o identificador. |

## Retenção e expurgo

O expurgo fica em `src/lib/prune-data.ts` e roda em `npm run db:prune` ou no cron autenticado `/api/cron/prune`. Prazos atuais:

- sessões expiradas/revogadas: 30 dias;
- códigos de e-mail expirados: 7 dias;
- sessões administrativas: 30 dias; códigos de recuperação usados: 180 dias;
- auditoria administrativa: 180 dias; execuções de lembretes: 90 dias;
- eventos de cobrança: 5 anos;
- avistamentos e origens de aquisição: configuráveis (`SIGHTING_RETENTION_DAYS`, `ATTRIBUTION_RETENTION_DAYS`);
- histórico de notificações: 365 dias; caixa interna: 180 dias;
- eventos de tag: 2 anos; resgates de benefícios: 5 anos;
- contadores de tentativas expirados: 1 dia;
- anexos órfãos de vacina: removidos após período de carência.

Backups seguem `BACKUP_RETENTION_DAYS` (padrão 14 dias). Registros mantidos por obrigação legal não são apagados pela exclusão de conta.
