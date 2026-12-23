# Arquitetura

## Visão geral

O Clube Nó Pet 2.0 é uma aplicação web Next.js com App Router, servida por um único processo Node atrás de um proxy reverso. O banco é SQLite acessado pelo Prisma com o adaptador `better-sqlite3`; anexos privados ficam em disco, fora do diretório do build.

```text
Navegador / PWA
        │ HTTPS
        ▼
Proxy reverso (Caddy) ──► Next.js (Node, porta interna)
                              ├── App Router (páginas e rotas /api)
                              ├── Prisma + better-sqlite3 ──► SQLite (volume persistente)
                              ├── Anexos de vacina (volume persistente)
                              └── Integrações: Mercado Pago, Resend, Web Push, WhatsApp (opcional)
```

## Camadas

| Camada | Local | Responsabilidade |
| --- | --- | --- |
| Páginas e rotas | `src/app` | Server Components, páginas públicas, painel administrativo e rotas HTTP em `src/app/api`. |
| Componentes | `src/components` | UI do tutor, abas, landing e painéis administrativos. Componentes de cliente usam `fetch` para as APIs. |
| Domínio | `src/lib` | Regras de sessão, planos, permissões, tags, benefícios, notificações, retenção, Prisma e utilitários puros. |
| Conteúdo estático | `src/data` | Receitas, textos e catálogos que ainda não são administráveis. |
| Tipos compartilhados | `src/types` | Contratos usados por componentes e respostas das APIs. |
| Banco | `prisma/schema.prisma`, `prisma/migrations` | Esquema, migrações SQL versionadas e banco de desenvolvimento. |
| PWA e estáticos | `public` | Manifesto, service worker, página offline, ícones e imagens. |
| Operação | `scripts` | Backup, expurgo, migração, seed de planos, E2E e utilitários de manutenção. |

## Ciclo de uma requisição

1. `src/proxy.ts` (`/api/:path*`) bloqueia métodos mutáveis com `Origin`/`Sec-Fetch-Site` de outra origem. Webhooks e cron não enviam `Origin` e são autenticados por segredo próprio.
2. A rota valida a sessão:
   - tutor: `getSessionUser()` (cookie `clube_no_pet_session`, JWT HS256, versão de sessão e sessão ativa no banco);
   - administração: `getAdminSession(permissão)` (cookie `clube_no_pet_admin_v2`, RBAC, MFA e reautenticação recente para escrita/exportação).
3. O corpo é validado com Zod e as regras de domínio rodam em `src/lib` (muitas em transação Prisma).
4. A resposta usa JSON e `Cache-Control: private, no-store`/`no-store` quando contém dados pessoais.
5. Ações administrativas relevantes são registradas em `AdminAuditLog`.

## Autenticação e autorização

- **Tutor:** JWT assinado com `JWT_SECRET` (mínimo de 32 caracteres em produção), `sessionVersion` invalida tokens antigos e `sessionId` permite revogação por sessão. A senha é derivada com scrypt.
- **Administração:** identidade própria em `AdminUser`, papéis em `src/lib/admin-permissions.ts`, TOTP, códigos de recuperação e sessão administrativa separada. Permissões são verificadas no servidor, nunca apenas na UI.
- **Titularidade:** rotas de pets, vacinas, pesos, lembretes, avistamentos, tags e anexos sempre filtram pelo `userId` da sessão. IDs enviados pelo cliente não são prova de vínculo.
- **Público:** `/encontrado/[token]` e `/tag/[token]` usam tokens opacos, `noindex` e exibem apenas o que o tutor autorizou bloco a bloco.

## Módulos de domínio

| Módulo | Arquivos principais | Responsabilidade |
| --- | --- | --- |
| Sessão e acesso | `auth.ts`, `session-token.ts`, `admin-auth.ts`, `admin-permissions.ts`, `admin-mfa.ts` | Login, sessão, RBAC, MFA e reautenticação. |
| Planos e permissões | `plans.ts`, `entitlements.ts`, `features.ts`, `membership.ts`, `plan-grants.ts` | Catálogo, limites, herança legada, concessões e recursos. |
| Cobrança | `mercadopago.ts`, `billing-sync.ts`, `billing.ts` | Webhook Mercado Pago, mapeamento de oferta, idempotência e reconciliação. |
| Pets e saúde | `pet-form.ts`, `pet-tutor.ts`, `pet-recovery.ts`, `pet-sighting.ts`, `vaccination-*.ts` | Cadastro, tutores, QR, avistamentos, anexos e lembretes. |
| Tags e produtos | `tags.ts`, `tag-activation.ts`, `tag-schemas.ts` | Ciclo de vida, ativação atômica, QR/NFC e catálogo. |
| Parceiros e benefícios | `partner-ref.ts`, `benefit-redemption.ts`, `attribution.ts`, `acquisition.ts` | Indicação, resgate transacional e atribuição first-touch. |
| Comunicação | `notifications.ts`, `email-templates.ts`, `email-delivery.ts`, `whatsapp.ts`, `notification-preferences.ts` | Dispatch central, preferências, modelos, provedores e histórico. |
| Retenção e privacidade | `retention-plan.ts`, `retention.ts`, `prune-data.ts` | Lembretes não manipulativos e expurgo de dados vencidos. |
| Segurança | `secrets.ts`, `rate-limit.ts`, `request-origin.ts`, `cron-auth.ts`, `admin-audit.ts` | Segredos, limites, origem, cron e auditoria. |
| Configuração | `legal.ts`, `site.ts` | `LegalSettings` com fallback de ambiente e URL pública centralizada. |

## Dados e armazenamento

- **SQLite:** um arquivo em volume persistente (`DATABASE_URL`). Escritas são serializadas; transações curtas são preferidas em fluxos concorrentes (claim de tag, resgate de benefício, cota de pets).
- **Anexos:** gravados em `VACCINATION_UPLOAD_DIR` (volume persistente), com nome UUID, permissões restritas e leitura autenticada. O banco guarda apenas o nome do arquivo.
- **Backups:** cópia consistente do SQLite + pasta de anexos em `BACKUP_DIR`, com retenção por idade. Ver [BACKUP-RESTORE.md](BACKUP-RESTORE.md).
- **Migrações:** executor próprio em `scripts/apply-migration.ts` (backup, verificação de integridade, contagem de registros e registro em `SchemaMigration`). `prisma migrate` não é usado como fonte de verdade operacional porque o banco histórico veio da v1.

## PWA e cache

- `public/manifest.json` define nome, ícones, escopo e `start_url`.
- `public/sw.js` faz precache apenas de estáticos e da página offline. Nunca guarda APIs, páginas autenticadas, documentos privados, coordenadas ou pagamentos.
- Atualização segura: o novo service worker fica em espera, o app avisa, pede confirmação, envia `SKIP_WAITING` e recarrega em `controllerchange`.

## Integrações externas

| Integração | Papel | Configuração |
| --- | --- | --- |
| Resend | E-mail transacional | **Admin → Integrações** (`IntegrationCredential`, cifrado) |
| Web Push | Notificações no navegador | `VAPID_*` (privada só no servidor) |
| Mercado Pago | Assinaturas (`preapproval`) e webhooks | **Admin → Integrações** (`IntegrationCredential`, cifrado) |
| WhatsApp Business | Canal opcional | **Admin → Integrações** (`IntegrationCredential`, cifrado); desabilitado por padrão |
| Geolocalização | Localização voluntária de avistamento | Permissão do navegador, sempre após ação explícita |

## Configuração

Precedência: **`LegalSettings` (painel)** → variável de ambiente → valor padrão do código, para parâmetros operacionais. Segredos (`JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PASSWORD`, `CRON_SECRET`) existem apenas no ambiente. As credenciais de integração (Mercado Pago e WhatsApp) são a exceção: ficam cifradas em `IntegrationCredential` e são editadas em **Admin → Integrações**. A chave pública e o assunto VAPID também são editados em **Admin → Integrações → Web Push**, mas continuam gravados em `LegalSettings`. `NEXT_PUBLIC_*` é reservado ao que pode ser enviado ao navegador.

## Operação

- Um processo Next atrás de HTTPS (Caddy) e systemd.
- Crons autenticados: lembretes, retenção e expurgo.
- Webhook Mercado Pago na URL direta do provedor.
- Monitoramento por `/api/health`, `ReminderRun`, inventário de backups e painel administrativo.

## Decisões arquiteturais

1. **Manter SQLite** enquanto a escala justificar; PostgreSQL fica como evolução documentada.
2. **Preservar tokens e URLs já emitidos**: tags, QR e NFC continuam válidos; a página `/tag/[token]` redireciona para a identificação existente.
3. **Não criar entidades sem fluxo real** (pedidos, estoque, chamados, CMS, analytics first-party) para evitar dados mortos.
4. **Regras de negócio em `src/lib`** e rotas finas, o que permite testes de integração do código real.
5. **Documentos e anexos privados** nunca em URL pública previsível.
6. **Configuração operacional no banco, segredos no ambiente**, para mudar parâmetros sem rebuild sem expor segredos.

## Limites conhecidos

- Sem armazenamento externo/antivírus para anexos.
- Sem CMS, pedidos, chamados ou analytics first-party.
- Área do parceiro desabilitada.
- Testes de interface e dispositivo físico manuais.
- CSP ainda permite estilos inline.
