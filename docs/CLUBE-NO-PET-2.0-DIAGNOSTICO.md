# Clube Nó Pet 2.0 — diagnóstico técnico

## Arquitetura e inventário

O lockfile registra Next.js 16.5.1, React 19.3.1, Prisma 7.10.1, Tailwind 4.3.5 e TypeScript 7.0.2. O App Router separa a landing em `/`, a área do tutor em `/app` e o painel em `/admin`. O Prisma usa SQLite através de better-sqlite3. `LegalSettings` centraliza configurações operacionais com fallback de ambiente. A instalação PWA usa manifesto e service worker, com cache para arquivos estáticos e página offline.

| Acesso | Rotas |
| --- | --- |
| Público | `/`, `/login`, `/afiliados`, `/encontrado/[token]`, `/legal/{termos,privacidade,reembolso}`, `/sitemap.xml`, `/robots.txt` |
| APIs públicas | `/api/health`, `/api/cep`, `/api/auth/{login,email-code,reset-password,register,verify-email}`, `/api/public/pets/[token]/sightings` e `/[sightingId]/location` |
| Tutor | `/app`; `/api/auth/{me,logout}`, `/api/account` e `/{export,password,plan,sessions,terms}`, `/api/{checklist,favorites}`, `/api/push/{subscribe,test}`, `/api/reminders` e `/{summary,[id],[id]/ics}` |
| Pets do tutor | `/api/pets`, `/api/pets/[id]` e `/{emergency,lost,recovery,sighting-preferences,sightings,weights,vaccinations}`; itens individuais de peso, avistamentos e vacinas, incluindo anexo de vacina |
| Administração | `/admin`; `/api/admin/{session,overview,legal,audit,email-test,reminders/run}`, `/api/admin/{users,billing}` e derivados `/{[id],export}` |
| Integrações | `/api/webhooks/mercadopago` autenticada por assinatura e `/api/cron/check-reminders` autenticada por segredo |

| Área | Modelos |
| --- | --- |
| Conta, configuração e operação | User, UserSession, AccountEmailCode, LegalSettings, AdminAuditLog, ReminderRun |
| Cobrança | BillingSubscription, BillingEvent |
| Identificação e recuperação | Pet, PetTutor, PetEmergencyInfo, PetSighting |
| Saúde e rotina | Vaccination, WeightEntry, HealthReminder, PushSubscription, ChecklistProgress, FavoriteRecipe |
| Freemium em desenvolvimento | Plan, PlanPrice, PlanFeature, PlanGrant; campos adicionais em User e BillingSubscription |

A sessão do tutor usa cookie JWT e registro revogável em UserSession. A sessão administrativa usa credencial e assinatura próprias. O fluxo Mercado Pago vincula compras pelo e-mail e aceita ajustes administrativos de vínculo. O Resend atende códigos de acesso e recuperação. Web Push com VAPID atende Saúde e Localizações. ViaCEP auxilia o endereço opcional. O cron calcula lembretes no fuso America/Sao_Paulo. Os scripts incluem backup SQLite e anexos, retenção, preenchimento de tutores e emissão de código de acesso.

## Reaproveitamento e lacunas

- **Nó Pet ID** reúne cartão digital, QR existente, link compatível com NFC, ficha de emergência, tutores, modo perdido e configurações de recuperação. O painel público registra abertura real e pede geolocalização após ação explícita. As coordenadas são tratadas no histórico autenticado. Preservar token, caminho, deduplicação e links antigos ao evoluir a navegação ou o domínio.
- **Nó Pet Saúde** reúne vacinas, comprovantes, peso, lembretes recorrentes, calendário, checklist e dados veterinários. Há exportação da conta. Medicamentos estruturados, documentos gerais e exportação avançada exigem evolução.
- **Nó Pet Tag** reaproveita o link de recuperação. Inventário físico, lotes, resgate seguro, estados de ativação, produtos e pedidos exigem implementação.
- **Nó Pet Benefícios** reaproveita passeio, petiscos e favoritos. Parceiros, ofertas regionais, cupons e resgate exigem implementação.
- **SaaS e administração** reaproveitam a cobrança, a conta, o painel, filtros, CSV e auditoria. O trabalho local adiciona catálogo, permissões parciais e APIs de cadastro gratuito e consulta de plano. A landing segue com a oferta anterior. Associação de ofertas do Mercado Pago a planos, previsão de downgrade, cadastro na interface e gestão administrativa do catálogo precisam ser integrados.
- ConfirmDialog, AppToasts, controles de paginação, formulário de pet, abas de conta e recuperação e componentes da landing fornecem os pontos de extensão. Conferir a montagem efetiva por rota antes de reaproveitar telas alternativas.

## Riscos e dívidas

1. **P0 — migração.** O executor valida a cópia antes de aplicar o SQL e confirma alterações, contagens, chaves estrangeiras e registro da versão na mesma transação. Se detectar estrutura v2 sem registro da migração, interrompe a operação para inspeção do esquema e do preenchimento.
2. **P0 — autorização comercial.** Em contas novas, o catálogo, a contagem da cota e a criação do pet usam a mesma transação. Erros de consulta chegam ao tratamento da requisição. Contas legadas mantêm a possibilidade de cadastrar pets como na v1. O comportamento após cancelamento ou reembolso dos novos planos depende das regras de cobrança da Fase 2.
3. **P0 — identidade de cobrança.** A consulta nova de permissões busca assinatura por e-mail, enquanto a administração permite vincular uma compra a outra conta. Verificar os dois caminhos antes de liberar upgrades. Amarrar o acesso a eventos autenticados, nunca ao redirecionamento de checkout.
4. **P0 — abuso.** O limitador em memória perde estado no restart e funciona por processo. Reavaliar limites e a origem confiável do IP conforme a topologia de proxy, principalmente para cadastro e coleta pública.
5. **P0 — privacidade.** Cobrir exposição de dados no perfil público, propriedade nas APIs, cache de anexos, revogação de sessão, exportação do titular e descobertas por crawler/prefetch. Tratar registros e anexos de backup como dados pessoais.
6. **P1 — escala.** SQLite continua adequado como hipótese para uma instância. Monitorar tamanho e retenção de BillingEvent, PetSighting e auditoria, tempo de backup, volume de anexos, bloqueios de escrita e índices das consultas paginadas. Manter banco e anexos em volume persistente.
7. **P0 — verificação de e-mail.** O login comum e a resolução de sessões passam a exigir que a verificação esteja concluída para contas pendentes. A liberação experimental de cadastro gratuito e catálogo fica desligada por padrão.

Os testes puros existentes cobrem membership, pipeline de cobrança, parsing do Mercado Pago e avistamentos. A cobertura precisa incluir permissões, migração, regressão de contas legadas, recuperação, rotas restritas, UI e fluxos PWA.

## Migração e rollback

Manter SQLite e usar SQL versionado em banco isolado. Ensaiar com dados representativos de contas legadas, assinaturas, pets e avistamentos. Validar cópia consistente, integridade, chaves estrangeiras, contagens, IDs e tokens após aplicar a migração, e repetir o comando para verificar idempotência. Uma instalação nova e uma base atualizada devem resultar no mesmo esquema, com preenchimento legado explícito na atualização.

Em implantação autorizada, parar as escritas e rotinas, preservar versão anterior do código e copiar banco e anexos a um destino restrito. Conferir restauração em outra pasta antes da troca. Se o ensaio de produção falhar antes da reabertura, restaurar a cópia do banco e dos anexos com o código anterior. Se houver registros novos, reconciliar escritas e eventos do Mercado Pago antes de restaurar uma cópia que os anteceda.

O operador deve parar a aplicação e o cron antes da cópia para manter consistência entre banco e anexos. O comando `npm run db:backup` inclui ambos quando configurado. O executor de migração gera sua própria cópia adicional do SQLite. Para voltar à v1, restaure o backup completo com a aplicação parada e use a versão correspondente do código. O ensaio local comparou os registros das 18 tabelas da v1 entre a cópia de segurança, a restauração e a base migrada.

## Atualização da Fase 3

O componente administrativo central foi dividido em telas por domínio. O layout compartilhado controla a navegação, e cada página/API continua verificando a sessão no servidor. Foram acrescentadas consultas administrativas de pets, métricas, integrações e monitoramento. A tabela de rotas atualizada e a matriz de implementação estão em [ADMIN.md](ADMIN.md).

A consulta de usuários passou a respeitar a regra freemium de retorno ao Essencial. Alterações de acesso e revogações de sessão exigem justificativa e gravam auditoria na mesma transação. A consulta de pets evita dados médicos, endereço, coordenadas e tokens. O build exclui o diretório operacional de backups do rastreamento estático.

Persistem os riscos de credencial administrativa compartilhada, ausência de RBAC/2FA, rate limit por processo e consultas de indicadores que precisam de avaliação de índices conforme o volume. A verificação de presença dos parâmetros de uma integração não confirma a disponibilidade do provedor. O inventário de backups também não substitui o ensaio de restauração. Este incremento usa o esquema da Fase 2.

## Atualização das Fases 8–11

As Fases 8–11 foram executadas no escopo local: segurança OWASP e infraestrutura, documentação do modelo de dados e das APIs, ampliação dos testes (unitários, integração em banco temporário e E2E por HTTP) e consolidação da documentação. O RBAC/2FA administrativo, o rate limit persistente e a proteção de origem foram implementados depois do texto acima. O estado atual, as pendências e os riscos remanescentes estão em [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md), [SEGURANCA-E-LGPD.md](SEGURANCA-E-LGPD.md) e [ARCHITECTURE.md](ARCHITECTURE.md). A publicação em produção continua sem autorização.
