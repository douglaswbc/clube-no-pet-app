# Testes

## Comandos

| Comando | O que faz |
| --- | --- |
| `npx prisma validate` | Valida o esquema Prisma. |
| `npm run db:generate` | Regenera o Prisma Client. |
| `npx tsc --noEmit` | Verifica tipos sem gerar arquivos. |
| `npm test` | Testes unitários e de integração (`tsx --test`). |
| `npm run build` | Build de produção (inclui checagem de tipos do Next). |
| `npm run test:e2e` | E2E por HTTP contra o build de produção. Exige `npm run build` antes. |
| `npm run db:prune` | Exercita o expurgo no banco atual (não é teste automatizado). |

## Organização

| Arquivo | Camada | Cobertura |
| --- | --- | --- |
| `membership.test.ts` | Unidade | Acesso, vencimento, reembolso, suspensão, freemium e concessão. |
| `billing-sync.test.ts` | Unidade | Sincronização de cobrança e precedência de eventos. |
| `mercadopago.test.ts` | Unidade | Assinatura HMAC do webhook, mapeamento de status, cobrança aprovada/estornada e extração do preapproval. |
| `pet-sighting.test.ts` | Unidade | Validação de acessos, coordenadas, crawlers e mensagens. |
| `admin-metrics.test.ts` | Unidade | Indicadores administrativos. |
| `admin-security.test.ts` | Unidade | RBAC, TOTP, criptografia de segredo, códigos de recuperação e CSV. |
| `email-templates.test.ts` | Unidade | Variáveis permitidas, renderização literal e texto simples. |
| `retention-plan.test.ts` | Unidade | Prioridade e dedupe mensal da rotina de retenção. |
| `request-origin.test.ts` | Unidade | Regra de origem/CSRF. |
| `tags.test.ts` | Unidade | Token, código de ativação, hash e transições de status. |
| `entitlements.test.ts` | Unidade | Plano gratuito, assinatura, downgrade sem apagar pets, concessão e limites. |
| `attribution.test.ts` | Unidade | Normalização de UTMs e descarte de PII. |
| `session-token.test.ts` | Unidade | Assinatura, verificação, expiração e adulteração do JWT. |
| `pet-form.test.ts` | Unidade | Telefone, foto como data URL e campos obrigatórios. |
| `admin-tabs.test.ts` | Unidade | Navegação por teclado das abas administrativas (setas, Home e End). |
| `database.integration.test.ts` | Integração | Banco SQLite temporário real: rate limit, exclusão/cascata, tag preservada, planos, ativação concorrente, resgate de benefício e expurgo. |
| `referral.integration.test.ts` | Integração | Banco temporário: geração de código, recompensa dupla após pagamento, idempotência, autoindicação recusada e revogação no estorno. |

O script `npm test` lista os arquivos explicitamente. Ao criar um teste, inclua-o no script (o Node não expande glob no Windows).

## Testes de integração

`src/lib/test-support/test-database.ts`:

1. Cria um diretório temporário com `mkdtemp`.
2. Aponta `DATABASE_URL` para um arquivo novo e roda `prisma db push` antes de importar `@/lib/prisma`.
3. Os testes importam os módulos dinamicamente, depois do ambiente configurado.
4. Ao final, desconecta o Prisma e remove o diretório.

Isso garante que `prisma/dev.db` nunca é tocado. Cada arquivo de teste roda em processo próprio.

## E2E por HTTP

`scripts/e2e-smoke.ts`:

1. Exige `.next/BUILD_ID`.
2. Cria banco temporário e sobe `next start` em porta livre (`127.0.0.1`).
3. Cria um titular com senha derivada por scrypt.
4. Valida: health sem dados internos, 401 sem sessão, login, lista/criação de pet, ativação da identificação, página pública sem e-mail, redirecionamento da tag para o QR, bloqueio de origem cruzada, exportação LGPD, cron autenticado e logout com revogação.
5. Sempre encerra o servidor e remove o banco temporário.

Não usa dados fictícios no banco de desenvolvimento.

## Cobertura dos critérios do TASK §67

Automatizado: autenticação e sessão, limite de tentativas, planos/limites/upgrade/downgrade/expiração, webhook e eventos, titularidade de pets, QR antigo (redirecionamento), perfil público, avistamento duplicado, ativação simultânea de tag, elegibilidade e limites de benefícios, permissões administrativas, expurgo e PWA (manifesto/SW/build).

Manual ou dependente de ambiente: envio real de e-mail, recuperação de senha com provedor, login administrativo com MFA na UI, acesso compartilhado entre tutores na UI, transferência de tag pelo painel, restauração de backup em produção, compatibilidade mobile, troca de domínio e leitura física de QR/NFC.

## Checklist manual antes do lançamento

- [ ] Cadastro gratuito e verificação de e-mail (com provedor de teste).
- [ ] Recuperação de senha.
- [ ] Login/logout e revogação de sessões.
- [ ] Upload de anexo, leitura e exclusão.
- [ ] QR Code impresso abrindo a página pública correta.
- [ ] Leitura NFC em aparelho físico.
- [ ] Compartilhamento de localização autorizado e negado.
- [ ] Ativação/resgate administrativo com auditoria.
- [ ] Login administrativo com MFA e reautenticação.
- [ ] PWA instalado, offline e atualização do service worker.
- [ ] Resoluções a partir de 320 px e navegação por teclado.
- [ ] Cron e monitoramento em execução.
- [ ] Backup e restauração em ambiente isolado.

## Limitações

- Sem Playwright/browser automatizado no projeto; a validação de UI é manual.
- Sem CI configurado; os comandos devem rodar no ambiente local/homologação.
- Envios externos reais dependem de credenciais e autorização.
