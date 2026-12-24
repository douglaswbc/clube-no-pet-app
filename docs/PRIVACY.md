# Privacidade e fluxos de dados

Este documento descreve **tecnicamente** como o Clube Nó Pet trata dados pessoais (LGPD, Lei nº 13.709/2018). Ele complementa a Política de Privacidade publicada em `/legal/privacidade` e não substitui revisão jurídica especializada.

## Controlador e contato

Razão social, CNPJ, endereço e e-mail do encarregado (DPO) vêm de `LegalSettings` e são exibidos na política publicada. Segredos e credenciais nunca fazem parte desses dados.

## Categorias de dados

| Categoria | Exemplos | Finalidade | Onde fica |
| --- | --- | --- | --- |
| Cadastro | nome, e-mail, hash de senha, termos aceitos, verificação de e-mail | Autenticação e contrato | `User` |
| Pets e tutores | nome do pet, espécie, raça, nascimento, peso, foto, endereço opcional, contatos | Identificação e recuperação | `Pet`, `PetTutor`, `PetEmergencyInfo` |
| Saúde | vacinas, pesos, lembretes, anexos | Histórico do tutor | `Vaccination`, `WeightEntry`, `HealthReminder`, disco privado |
| Identificação pública | token de recuperação, blocos autorizados (contato, emergência, vacinas, observações, endereço) | Reencontro do pet | `Pet`, `PetSighting` |
| Assinatura | e-mail da compra, status, período pago, plano contratado e plano agendado em troca futura, IDs do provedor | Acesso e obrigação legal | `BillingSubscription`, `BillingEvent` |
| Indicação e comissão de parceiro | código vinculado (tutor ou parceiro), indicador/parceiro, intenção e pagamento de origem, valor/percentual da comissão | Execução do programa de indicação/afiliados | `Referral`, `AcquisitionLead`, `PartnerCommission` |
| Notificações | preferências, avisos internos, logs com destinatário mascarado, endpoint push | Comunicação consentida | `Notification*`, `PushSubscription` |
| Atribuição | UTMs, código de indicação, campanha/parceiro, caminho | Medir aquisição sem PII | `AcquisitionLead`, `TagEvent.metadata` |
| Segurança | IP, agente do navegador, sessões, auditoria administrativa | Prevenção a fraude e abuso | `UserSession`, `AdminSession`, `AdminAuditLog`, `RateLimitBucket` (chave com hash) |
| WhatsApp | telefone e datas de opt-in/out | Canal opcional | `User` |

Não recebemos nem armazenamos número de cartão: a cobrança acontece no provedor.

## Bases legais (mapeamento técnico, sujeito a revisão jurídica)

- **Execução de contrato:** conta, pets, assinatura, suporte operacional.
- **Consentimento:** Web Push, WhatsApp, compartilhamento de contato/emergência/vacinas/observações/endereço na página pública, localização voluntária de avistamento.
- **Obrigação legal:** registros de cobrança e fiscais.
- **Legítimo interesse:** segurança, prevenção a abuso, logs limitados e auditoria, com minimização.

Consentimentos podem ser revogados na Conta, na Identidade Digital Pet e nas preferências de notificação. Segurança e avisos essenciais não podem ser desativados por configuração comercial.

## Fluxo do QR Code / NFC

1. O tutor ativa a identificação; o servidor gera um `recoveryToken` opaco.
2. O visitante abre `/encontrado/<token>` ou `/tag/<token>`.
3. A página mostra nome do pet e **somente** os blocos marcados pelo tutor. Contato do tutor é opt-in (padrão desmarcado).
4. Se o visitante compartilhar a localização, isso só ocorre após ação explícita e permissão do navegador. As coordenadas ficam visíveis apenas ao tutor autenticado e nunca na página pública.
5. Aberturas são registradas em `PetSighting` com deduplicação; crawlers e prefetch não contam como acesso humano.

## Fluxo de notificações

`dispatchNotification` decide canais (push, e-mail, WhatsApp, caixa interna) por categoria, preferência, consentimento, limite diário e orçamento. Cada tentativa vira `NotificationLog` com destinatário mascarado, sem corpo de terceiros nem coordenadas. Falha em um canal não bloqueia os demais.

## Fluxo de atribuição

Parâmetros de campanha são normalizados e valores que pareçam e-mail/telefone/documento são descartados. A atribuição é first-touch e aparece em relatórios apenas de forma agregada; parceiros não recebem dados individuais.

## Retenção e expurgo

O expurgo está em `src/lib/prune-data.ts` (`npm run db:prune` ou `/api/cron/prune`):

| Dado | Prazo |
| --- | --- |
| Sessões expiradas/revogadas | 30 dias |
| Códigos de e-mail expirados | 7 dias |
| Sessões administrativas | 30 dias |
| Códigos de recuperação usados | 180 dias |
| Auditoria administrativa | 180 dias |
| Execuções de lembretes | 90 dias |
| Eventos de cobrança | 5 anos |
| Avistamentos | `SIGHTING_RETENTION_DAYS` (padrão 365) |
| Origens de aquisição | `ATTRIBUTION_RETENTION_DAYS` (padrão 730) |
| Histórico de notificações | 365 dias |
| Caixa interna | 180 dias |
| Eventos de tag | 2 anos |
| Resgates de benefício | 5 anos |
| Contadores de tentativas | 1 dia após expirar |
| Backups | 14 dias (`BACKUP_RETENTION_DAYS`) |
| Anexos órfãos | Após período de carência |

Dados mantidos por obrigação legal não são apagados pela exclusão de conta. A exclusão de conta remove dados pessoais por cascata e preserva registros de cobrança.

## Direitos do titular

- Consultar: Conta e Identidade Digital Pet.
- Atualizar: nome em `PATCH /api/account/profile`; demais dados nas telas próprias.
- Exportar: `GET /api/account/export` (JSON), limitado a 3/h.
- Gerenciar consentimentos: Conta, preferências, WhatsApp e compartilhamento público.
- Excluir: `DELETE /api/account`, com confirmação de senha.
- Sessões: listar e revogar em `GET/DELETE /api/account/sessions`.

## Compartilhamento com terceiros

| Terceiro | Dados | Condição |
| --- | --- | --- |
| Mercado Pago | E-mail da compra, identificadores de assinatura e pagamento | Contratação |
| Resend | E-mail e conteúdo do aviso | Envio de e-mail |
| Serviço de Web Push | Endpoint e chaves públicas do dispositivo | Inscrição consentida |
| Meta/WhatsApp | Telefone e template | Opt-in + provedor configurado |
| Provedor de CEP | CEP digitado | Uso do campo de endereço |

## Segurança

HTTPS, cookies `HttpOnly`/`Secure`/`SameSite`, senha com scrypt, tokens opacos, autorização server-side, rate limit persistente, validação de origem, uploads privados com tipo real, logs minimizados e auditoria administrativa. Detalhes e pendências em [SEGURANCA-E-LGPD.md](SEGURANCA-E-LGPD.md).

## Pendências

- Troca de e-mail com verificação do novo endereço.
- Histórico dedicado de consentimentos (hoje datas e preferências registradas nos próprios modelos).
- Armazenamento externo/antivírus para anexos.
- Revisão jurídica formal do mapeamento de bases legais.
