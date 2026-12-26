# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). O projeto ainda não teve lançamento público da versão 2.0; as entradas abaixo registram o trabalho local na branch `feature/clube-no-pet-v2`.

## [Não lançado] — Clube Nó Pet 2.0

### Fase 1 — Fundação, arquitetura e segurança
- Diagnóstico técnico, roadmap e inventário da v1.
- Backup e migração versionada com validação de integridade e contagens.
- Segurança essencial: sessões, autorização server-side, cabeçalhos, cota transacional de pets e bloqueio de conta.

### Fase 2 — Freemium e assinaturas
- Cadastro gratuito com verificação de e-mail.
- Catálogo dinâmico de planos, preços versionados, permissões e limites.
- Webhook Hotmart com assinatura válida, idempotência e preservação de assinaturas existentes.
- Retorno ao plano Essencial sem apagar dados.

### Ajustes comerciais e operacionais (26/12)
- Landing de preços alinhada aos três planos: Essencial gratuito com identidade/QR/modo perdido/conteúdo, e recursos de saúde, lembretes e notificações nos planos pagos; anual destacado como melhor valor e chamada ao combo Anual + Tag QR.
- `PlanPrice.provider` migrado de `hotmart` para `mercadopago` via `20261226_mercadopago_provider`.
- `AGENTS.md` documenta o fluxo de deploy, migração, backup e agendamentos na VPS.

### Migração de cobrança e indicações (em andamento)
- Assinaturas do Mercado Pago (`preapproval`) com webhook validado por HMAC e recurso reconsultado na API.
- Checkout dinâmico ao escolher o plano: assinatura `pending` com `payer_email` da sessão, `init_point` gerado por contratação, reutilização da pendente por 24h e renovação para assinatura vencida.
- Upgrade/downgrade na aba Conta: troca entre planos pagos na próxima renovação mantendo a periodicidade, retorno ao Essencial cancelando cobranças futuras sem apagar dados, e reorganização da conta em abas (Geral, Plano e cobrança, Indicações, Notificações, Segurança e dados).
- Indicação por URL compartilhável (`/cadastro?ref=...`) com associação pendente já no cadastro, reaproveitada automaticamente no primeiro checkout; botão de assinar independente do código de indicação e diagnóstico do checkout com código de suporte.
- Vínculo único e permanente de indicação (tutor ou parceiro): código preenchido e travado nos planos, vínculo manual concluído na hora, comissão do parceiro na primeira cobrança aprovada e correção somente pelo admin com auditoria.
- Rotas do app com navegação sincronizada à URL (`tab`/`petId`/`petSection`/`contaSection`/`clubeSection`, com aliases legados), sessão expirada tratada, barra inferior em 5 itens + Mais, retorno ao destino após login/cadastro, `/parceiro` redirecionando para `/afiliados` e 404 com a identidade do Clube.
- `/afiliados` com área logada (link, QR e métricas) e admin reorganizado: **Afiliados** separado de **Campanhas**, com comissões e atribuição; Parceiros em abas com responsável vinculado.
- Credenciais de integração (Mercado Pago, WhatsApp e Resend) editáveis no painel, cifradas com AES-256-GCM.
- Programa de indicação entre tutores com código pessoal, recompensa de 30 dias para as duas partes e revogação em estorno.
- Página de integrações reorganizada em abas por provedor.
- Configuração de Web Push (chave pública e assunto VAPID) movida para **Admin → Integrações**; **Documentos legais e oferta** organizada em abas (documentos legais, oferta e configurações do sistema).
- Hotmart removida do aplicativo e do webhook de cobrança; as assinaturas passam a ser lidas apenas do Mercado Pago.
- Links fixos de checkout legados removidos de **Documentos legais e oferta**, **Planos e ofertas**, `LegalSettings`, `PlanPrice` e variáveis `NEXT_PUBLIC_CHECKOUT_*`; os botões da landing levam ao cadastro e o checkout do Mercado Pago é sempre gerado na contratação.

### Fase 3 — Painel administrativo
- Shell modular responsivo, rotas e APIs por módulo.
- Contas administrativas individuais, RBAC, TOTP, recuperação, reautenticação e auditoria.
- Indicadores reais, filtros, paginação e monitoramento.
- Área do tutor para acesso e sessões com justificativa.

### Fase 4 — Landing page e área do tutor
- Nova landing com a oferta do Clube.
- Cadastro, login e app do tutor.
- Acessibilidade, metadados e PWA.

### Fase 5 — Tags e produtos
- Lotes, tags, tokens públicos e códigos de ativação.
- `/tag/[token]`, ativação/vinculação segura e operação administrativa.
- Catálogo de produtos.

### Fase 6 — Parceiros e benefícios
- Parceiros, benefícios, resgates, campanhas e atribuição first-touch.
- Preferências de notificação.
- Área do parceiro desabilitada até ter autenticação própria.

### Fase 7 — Comunicação, retenção e crescimento
- Dispatch central de notificações (push, e-mail, WhatsApp oficial e caixa interna).
- Preferências por categoria/canal, deduplicação, limite diário e orçamento de WhatsApp.
- Modelos de e-mail editáveis, central administrativa e envio em massa controlado.
- Rotina de retenção não manipulativa e atribuição de ativações.

### Fase 8 — Segurança, privacidade e infraestrutura
- Proteção de origem/CSRF nas APIs.
- Rate limit persistente (`RateLimitBucket`) nas rotas de autenticação.
- Endurecimento de uploads (magic bytes, limites, permissões, CSP e cota).
- Exportação LGPD ampliada, atualização de perfil e controles explícitos de compartilhamento no QR público.
- Atualização segura do service worker e cache restrito.
- Expurgo centralizado e cron `/api/cron/prune`.
- Retenção de backups por idade e limpeza de pastas `uploads-*`.
- URL pública centralizada, canonical nas páginas legais, `robots.txt` revisado e guia de migração de domínio.

### Fase 9 — Modelos de dados e APIs
- `docs/DATA-MODEL.md` com relações, índices, exclusão e responsabilidades.
- `docs/API.md` com convenções, permissões, erros e catálogo de rotas.
- Nenhuma entidade redundante criada; entidades sem fluxo real documentadas como adiadas.

### Fase 10 — Testes e critérios de aceitação
- Novos testes unitários de planos, atribuição, sessão e formulário de pet.
- Testes de integração em banco temporário para limite persistente, exclusão/cascata, tags, planos, resgate e expurgo.
- Extração de regras reais para `tag-activation`, `benefit-redemption` e `session-token`, testadas pela rota.
- E2E por HTTP (`npm run test:e2e`).
- Total: 108 testes automatizados + E2E.

### Fase 11 — Documentação e entrega
- `ARCHITECTURE.md`, `PRIVACY.md`, `TAGS.md`, `PARTNERS.md`, `DEPLOYMENT.md`, `BACKUP-RESTORE.md`, `TESTING.md` e este changelog.
- README, AGENTS.md, .env.example e controle de implementação atualizados.

### Melhorias de UI/UX
- `/admin/planos` passou a usar uma lista de abas acessível: cada plano abre em seu próprio painel, com nome e status visíveis, em vez de uma página longa com todos os formulários abertos.
- Componente reutilizável `AdminTabs` com navegação por setas/Home/End, foco visível, área de toque adequada e painéis que permanecem montados para não perder dados digitados.
- Após salvar, criar ou alterar uma oferta, o painel volta para a aba do plano correspondente.
- O formulário de criação/duplicação de plano ficou recolhível e a pré-visualização de e-mail usa a origem atual em vez de um domínio fixo.

### Segurança
- Cookies `HttpOnly`, `Secure` em produção, `SameSite=Lax` (tutor) e `Strict` (admin).
- JWT de sessão com versão e ID de sessão; senha com scrypt.
- Autorização por titularidade em todas as rotas de dados pessoais.
- Validação de origem, rate limit persistente, comparação timing-safe de segredos e webhook idempotente.
- Anexos privados com nome UUID, tipo real, permissões restritas e leitura autenticada.

### Pendências conhecidas
- Envio real de e-mail/WhatsApp/push depende de provedor e autorização.
- Validação manual em navegador/dispositivo físico.
- Armazenamento externo/antivírus de anexos.
- Troca de e-mail com verificação e histórico de consentimentos.
- Área do parceiro, pedidos/estoque, chamados, CMS e analytics first-party.
- Migração para o domínio definitivo e publicação em produção (sem autorização até o momento).
