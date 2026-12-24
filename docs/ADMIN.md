# Administração do Clube Nó Pet

## Estado da Fase 3

O painel administrativo da Fase 3 está concluído no escopo implementável neste repositório. Os módulos das fases seguintes (tags, produtos, parceiros, benefícios, campanhas, afiliados, comunicação e retenção) foram adicionados com domínio e operação próprios. A área do parceiro (`/parceiro`) continua desabilitada até ter autenticação e autorização próprias.

O painel usa rotas próprias e um layout comum em `src/app/admin/layout.tsx`. `AdminShell` oferece menu lateral no desktop, drawer modal no celular, caminho da página e saída da sessão. Os módulos buscam apenas os dados que utilizam. O carregamento cancela consultas anteriores quando os filtros mudam.

| Rota | Operação disponível |
| --- | --- |
| `/admin` | Indicadores operacionais reais, cadastros por período e receita recorrente conhecida |
| `/admin/analytics` | Métricas operacionais reais + definições reservadas; relatórios/funis/coortes/atribuição ficam como "dados insuficientes" até instrumentação first-party |
| `/admin/usuarios` | Busca, filtros (acesso/plano/data/senha/pets/push), detalhes, consentimentos, acesso com justificativa, sessões, concessão promocional com validade e auditoria |
| `/admin/pets` | Busca/filtros por nome, espécie, raça, identificação, modo perdido e inconsistências, com paginação e minimização de dados |
| `/admin/assinaturas` | Consulta, filtros, vínculo de conta e exportação |
| `/admin/planos` | Catálogo, permissões, versões de ofertas, criação/duplicação e disponibilidade |
| `/admin/financeiro` | MRR/ARR/ARPU conhecido por contratos atuais (BRL), com limitações explícitas; sem Conciliação de caixa |
| `/admin/tags` | Lotes, emissão, estados, transferência assistida, impressão e QR das tags |
| `/admin/produtos` | Catálogo de produtos físicos, digitais e serviços |
| `/admin/parceiros` | Abas Parceiros/Cadastro/Relatório: cadastro comercial, responsável (conta do parceiro), código de indicação, QR do link, vínculo com tags e relatório agregado sem PII |
| `/admin/beneficios` | Catálogo de benefícios, elegibilidade, validade e acompanhamento de resgates |
| `/admin/afiliados` | Programa de afiliados em abas: visão geral, afiliados (parceiros e responsáveis), comissões (repasse manual e CSV), atribuição agregada e correções auditadas de vínculo de indicação |
| `/admin/campanhas` | Campanhas por UTM, vínculo opcional a parceiro e cadastros atribuídos |
| `/admin/notificacoes` | Central de envios: filtros por canal/categoria/tipo/status/data, histórico, falhas, reprocessamento, execução de lembretes e retenção, e comunicação em massa segmentada com confirmação |
| `/admin/emails` | Modelos de e-mail: visualização, edição, pré-visualização, teste, restauração do padrão e validação das variáveis permitidas |
| `/admin/documentos` | Documentos legais, oferta e configurações operacionais, organizados em abas por área |
| `/admin/integracoes` | Presença de configuração de Mercado Pago, WhatsApp Business, Resend e Web Push em abas, credenciais cifradas editáveis, configuração de Web Push (chave pública e assunto VAPID) e atividades registradas |
| `/admin/monitoramento` | Conexão com o banco, execuções, falhas, espaço no volume e inventário local de backups |
| `/admin/auditoria` | Consulta por administrador, ação, alvo e intervalo de datas |
| `/admin/seguranca` | Conta administrativa individual, papel/permissões, MFA TOTP, códigos de recuperação, reautenticação recente, revogação de sessões e gestão de contas admin (superadmin) |

APIs administrativas validam sessão/permissão no servidor e respondem com `Cache-Control: private, no-store` (ou `no-store` onde aplicável). O layout não substitui a autorização das páginas, APIs ou ações de servidor.

## Segurança administrativa (item 38)

- Sessão administrativa individual em cookie dedicado (`clube_no_pet_admin_v2`), com hash de token no banco (`AdminSession`) e revogação.
- Fallback legado por ambiente (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) preservado para compatibilidade operacional; ao usar legado a sessão admin v2 é removida.
- RBAC por papel (`viewer`, `support`, `editor`, `finance`, `superadmin`) aplicado no servidor (`getAdminSession(permission)` / `canAdmin`).
- MFA TOTP (enrollment/confirmação), códigos de recuperação de uso único, troca de senha, revogação de sessões e reset administrativo.
- Ações sensíveis exigem autenticação recente (janela de 15 minutos) além da permissão.
- Credenciais de integração (Mercado Pago, WhatsApp e Resend) são gravadas cifradas em `IntegrationCredential` com AES-256-GCM derivado de `ADMIN_SESSION_SECRET`, editáveis em **Admin → Integrações** por quem tem `integrations.write`. A API nunca devolve o valor, apenas o estado e a origem.
- Auditoria registra ações administrativas relevantes (incluindo segurança, acesso/sessões, concessões, exportações, alterações de catálogo).
- Segredos permanecem apenas em variáveis de ambiente; o banco não armazena segredo TOTP em texto puro.

## Dados e minimização

- Pets: a lista retorna dados operacionais (nome, espécie, raça, responsável, cadastro, identificação, modo perdido, contagens e inconsistências). Não retorna tokens, coordenadas, telefones, endereço residencial ou dados médicos.
- Usuários: não expõe senhas, códigos secretos ou tokens de sessão. Alterar acesso e encerrar sessões exige justificativa (10 a 300 caracteres), confirmação e registro de auditoria; a alteração de acesso valida estado anterior e grava auditoria na mesma transação.
- Financeiro: usa apenas contratos/assinaturas conhecidas; não expõe dados de pagamento sensíveis além do necessário para operação administrativa.
- Parceiros e campanhas: relatórios mostram apenas contagens agregadas de cadastros atribuídos, origens, resgates, benefícios e tags. Nome, e-mail, telefone, endereço e localização de tutor nunca são enviados ao parceiro. O histórico de saúde não é compartilhado sem autorização específica.
- Notificações: a central lista metadados operacionais (canal, categoria, tipo, status, tentativas, erro, custo e destinatário mascarado). O corpo completo fica no registro interno e não é usado para enriquecer relatórios. WhatsApp só aparece com opt-in e nunca inclui coordenadas. O reprocessamento revalida preferências e consentimentos antes de tentar novamente.
- Comunicação em massa: aceita apenas segmento com opt-in de marketing ou lista explícita de até 50 contas, exige a confirmação `ENVIAR` e grava um lote na auditoria. WhatsApp promocional não entra no envio em massa.
- Retenção: usa somente dados já existentes da conta, no máximo um lembrete por conta por mês, sem gamificação, pontos ou pressão. Lembretes de saúde deixam claro que não substituem avaliação veterinária.

## Metodologia dos indicadores

- Cadastros são agrupados por dia em `America/Sao_Paulo`. O seletor oferece hoje, 7, 30 e 90 dias, mês atual e janela personalizada de até 366 dias.
- MRR conhecido soma preços contratados registrados em `BillingSubscription` das assinaturas atualmente ativas, com autorização do provedor e vigência futura. Valor anual é dividido por 12. Preço ausente/zero/periodicidade desconhecida fica fora da soma e é contado como condição insuficiente. Concessões manuais e acessos legados sem cobrança não entram.
- ARR conhecido = MRR conhecido × 12. ARPU conhecido só é exibido quando não há condições desconhecidas/donos desconhecidos no recorte usado.
- Esses valores são receita recorrente normalizada. Não representam recebimentos, Conciliação bancária, receita líquida ou lucro.
- CAC/LTV/churn/conversão/funis/coortes/atribuição não são calculados sem dados confiáveis; a UI mostra "dados insuficientes" quando aplicável.

## Integrações e backups

Configuração presente significa que os parâmetros exigidos foram encontrados. A tela não faz chamada de teste automática aos provedores nem afirma entrega/disponibilidade. O teste de e-mail e a execução de lembretes são ações explícitas do operador.

O inventário de backups lê `BACKUP_DIR` (padrão `backups`) e lista até 20 arquivos no formato esperado, com tamanho/modificação e presença da pasta de anexos. Não oferece download/execução/exclusão/restauração pelo navegador. A presença de cópia não comprova integridade/restauração; a restauração segue o procedimento operacional do README/diagnóstico.

## Limites e pendências externas (não bloqueiam a Fase 3)

- Analytics first-party completo (eventos/funis/coortes/UTM/atribuição) depende de instrumentação e armazenamento de eventos; não há dados fictícios.
- Relatório financeiro de caixa/Conciliação/taxas/Comissões líquidas depende de dados do provedor/contabilidade não disponíveis no banco local.
- Tags, produtos, parceiros, benefícios, campanhas, atribuição e comunicação têm base local nas Fases 5–7. Conteúdo editorial, chamados e integrações externas de comunicação permanecem pendentes.
- Envios reais de e-mail, WhatsApp e push dependem de provedor, consentimento e configuração; sem isso a central registra a intenção/bloqueio e não afirma entrega. CAC/LTV continuam dependentes de instrumentação first-party.
- A rotina de retenção pode ser executada pelo painel ou pelo cron (`GET /api/cron/retention`); a validação por cliques e o envio real em dispositivo/navegador continuam pendentes.
- A área do parceiro (`/parceiro`) continua desabilitada até ter autenticação, escopo de dados e auditoria próprios.
- Validação comercial final (Mercado Pago/Resend) depende de configuração externa.
- Reautenticação recente/MFA exigem que o admin individual esteja enrolado; o fallback legado permanece apenas para compatibilidade controlada por ambiente.

## Implantação e rollback

As migrações das Fases 5, 6 e 7 (`20261212_tags_products`, `20261212_phase6_partners_benefits`, `20261212_notification_preferences`, `20261212_attribution_retention` e `20261212_phase7_notifications`) foram aplicadas apenas no banco local, com backup prévio. Nenhuma migração ou publicação foi feita em produção nesta sessão.

Rollback: reverter o conjunto de rotas/componentes/APIs/docs da Fase 3 junto (interface e servidor), preservando registros de auditoria já gravados.
