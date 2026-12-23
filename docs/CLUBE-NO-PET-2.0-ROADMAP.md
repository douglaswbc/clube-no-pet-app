# Clube Nó Pet 2.0 — roadmap

| Fase | Objetivo e dependências | Arquivos e dados | Aceitação e verificação |
| --- | --- | --- | --- |
| 1 · Fundação | Inventariar, estabilizar migração e segurança essencial | docs, scripts de backup e migração, SQLite | Banco v1 restaurável, IDs e contagens preservados, integridade e repetição verificadas |
| 2 · Freemium | Fase 1. Integrar cadastro, catálogo, cotas e Mercado Pago | auth, planos, conta, webhook e BillingSubscription | Cadastro sem cartão, limite concorrente, expiração, cancelamento e eventos fora de ordem |
| 3 · Administração | Fase 2 para catálogo e assinaturas | AdminPanel, APIs admin, auditoria e modelos de cada domínio | Indicadores reais, filtros, permissões, acessibilidade e auditoria |
| 4 · Site e tutor | Fase 2 para preços e cadastro. Fase 3 para operação | landing, login, app, metadados e configurações | Cadastro completo, navegação responsiva, links anteriores e PWA funcionais |
| 5 · Tags e produtos | Fases 1–4. Preservar perfil público | inventário, lotes, ativação, produtos e pedidos | Código de ativação descartável, vínculo autorizado e QR/NFC compatíveis |
| 6 · Parceiros | Fases 2–4. Distribuição depende da fase 5 | parceiros, ofertas, cupons e clube | Elegibilidade regional, validade e resgate concorrente |
| 7 · Crescimento | Fases 2–6 e configuração de provedores | preferências, consentimentos, eventos e comunicação | Opt-in, opt-out, idempotência, envio e atribuição verificáveis |
| 8 · Segurança e infraestrutura | Aplicar controles P0 desde a fase 1 e repetir após mudanças | uploads, cookies, API, cron, PWA, domínio e SEO | Propriedade, privacidade, cache, restauração e compatibilidade validados |
| 9 · Dados e APIs | Entregar com cada módulo das fases 2–8 | Prisma, migrações e rotas App Router | Integridade, paginação, contratos e erros consistentes |
| 10 · Testes | Rodar a cada fase e consolidar antes da entrega | testes unitários, integração e fluxos do tutor e admin | Tipos, testes, build e ensaio local com banco isolado |
| 11 · Entrega | Consolidar desde a fase 1 | documentação e controle de progresso | Migração, implantação e rollback reproduzíveis |

O P0 inclui fundação, freemium, administração central, landing, tutor, privacidade e PWA. Tags, pedidos, parceiros e benefícios entram em P1. WhatsApp oficial, suporte avançado e automações entram em P2. PostgreSQL e as demais evoluções P3 ficam adiadas. Desabilitar módulos incompletos por configuração antes de expor navegação. Para rollback de mudanças de código, voltar à versão anterior. Para mudanças de dados, usar o ensaio e o procedimento descritos no diagnóstico, com reconciliação de escritas e webhooks quando necessário.

## Entrega da Fase 1

| Área | Alteração |
| --- | --- |
| Banco | SQLite e Prisma permanecem. A migração versionada do trabalho preparatório introduz Plan, PlanPrice, PlanFeature e PlanGrant e acrescenta campos em User e BillingSubscription. O executor faz backup, valida a integridade e a contagem e registra a versão em SchemaMigration dentro da transação. O Prisma reconhece a tabela de registro. |
| APIs | Sessões e login recusam contas pendentes de verificação. A criação de pets aplica a cota a contas novas dentro da transação de escrita. A operação administrativa de recuperação usa o status devolvido pelo serviço de e-mail. |
| Interface | As telas atuais seguem com os fluxos existentes. Cadastro gratuito e catálogo ficam atrás da liberação experimental de servidor. A ligação dessas APIs com a interface pertence à Fase 2. |
| Dependências | Next.js App Router, Prisma, SQLite, better-sqlite3 e variáveis de ambiente documentadas. A validação usa um banco v1 sintético e o banco migrado em uma pasta temporária. |
| Aceitação | Migração repetível com backup restaurável, dados legados preservados, autorização validada via HTTP, checagem de tipos, testes e build. |
| Riscos e rollback | SQLite serializa escritas, então ensaiar a janela de manutenção e acompanhar bloqueios em uso real. Recuperar código, banco e anexos da versão anterior conforme o diagnóstico. |

A Fase 2 usa essa base para concluir o onboarding, integrar as permissões à interface e vincular ofertas e eventos do Mercado Pago ao catálogo. O lançamento comercial continua condicionado à validação das integrações e da oferta.

## Andamento da Fase 3

A base administrativa ganhou rotas próprias, menu lateral responsivo, consulta de pets, filtros de auditoria, consentimentos e justificativa nas ações de acesso/sessões. Visão geral, cadastros por período, MRR/ARR conhecidos, integrações e monitoramento reaproveitam os registros atuais. Este incremento não altera o esquema e não exige nova migração.

O [guia administrativo](ADMIN.md) relaciona os grupos dos itens 16–40 do TASK ao que está disponível e ao que permanece pendente. A segurança administrativa com contas individuais, RBAC e 2FA está implementada. Tags, produtos, parceiros, benefícios e campanhas têm módulos administrativos próprios no escopo local das Fases 5–6. A área do parceiro (`/parceiro`) e os relatórios de CAC/LTV continuam pendentes de autenticação própria e de instrumentação first-party. A administração completa permanece em implementação.

## Progresso das Fases 8–11

| Fase | Situação local | Evidência |
| --- | --- | --- |
| 8 · Segurança e infraestrutura | Concluída no escopo local | Proteção de origem, rate limit persistente, uploads endurecidos, LGPD ampliada, PWA seguro, expurgo, domínio e SEO |
| 9 · Dados e APIs | Concluída (avaliação) | [DATA-MODEL.md](DATA-MODEL.md) e [API.md](API.md); nenhuma entidade sem fluxo real |
| 10 · Testes | Concluída no escopo local | 102 testes automatizados + E2E por HTTP; [TESTING.md](TESTING.md) |
| 11 · Entrega | Documentação concluída; publicação pendente de autorização | [DEPLOYMENT.md](DEPLOYMENT.md), [BACKUP-RESTORE.md](BACKUP-RESTORE.md), [CHANGELOG.md](CHANGELOG.md) |

Itens que dependem de provedores externos, dispositivo físico, validação de interface ou autorização de produção continuam abertos e não são declarados concluídos.
