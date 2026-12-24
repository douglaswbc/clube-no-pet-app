# Cobrança e planos da versão 2

Assinaturas e eventos ficam em `BillingSubscription` e `BillingEvent`. A área **Admin → Gerenciar planos e ofertas** edita as regras do catálogo. Cada edição de preço gera uma versão e preserva a versão anterior para reconhecer renovações de ofertas antigas. A edição no Clube tem efeito apenas sobre o catálogo interno.

## Mercado Pago

A cobrança usa **Assinaturas** do Mercado Pago (`preapproval`). As credenciais são configuradas exclusivamente em **Admin → Integrações** e ficam cifradas em `IntegrationCredential` (AES-256-GCM derivado de `ADMIN_SESSION_SECRET`). O fallback por variáveis de ambiente existe apenas para instalações antigas e não deve ser usado em novas instalações. Nunca grave o Access Token ou o secret de Webhooks em texto puro.

1. Em **Admin → Integrações → Mercado Pago**, preencha `Access Token`, `Public Key`, `Secret de Webhooks` e habilite a integração.
2. Cadastre a URL `https://SEU-DOMINIO/api/webhooks/mercadopago` no painel do Mercado Pago para os tópicos de Assinaturas e Pagamentos (`subscription_preapproval`, `subscription_authorized_payment`, `payment`). Configure também a **URL pública HTTPS** do site em **Admin → Documentos legais e oferta → Configurações do sistema** (ou `NEXT_PUBLIC_SITE_URL`): ela monta o `back_url` do checkout e, em produção, URL ausente ou `http://localhost` faz o checkout responder `503` em vez de enviar um retorno inválido ao provedor.
3. O checkout (`POST /api/billing/checkout`) exige sessão válida (inclusive de conta com assinatura vencida, para renovar; conta suspensa fica fora), cria uma `BillingIntent` e uma assinatura `pending` com `payer_email` da sessão e `external_reference` igual ao id da intenção. A intenção guarda plano, período e código de indicação. A resposta traz o `init_point` dinâmico do Mercado Pago, para onde o comprador é enviado para escolher o meio de pagamento e autorizar a cobrança — não há URL fixa de checkout no fluxo com catálogo ativo. Cliques repetidos em até 24h reutilizam a assinatura pendente (mesma intenção/plano/período/indicação) quando o provedor ainda a informa como `pending`; quem já tem assinatura vigente recebe `409`. Se nenhum código for informado, o checkout usa a indicação pendente criada pelo cadastro pela URL compartilhada. Falhas do provedor retornam `502` com um código de suporte; os logs registram status, código e `request-id` do Mercado Pago, sem credenciais nem dados do comprador. O período de acesso só é liberado após webhook validado e recurso reconsultado, nunca pelo retorno do checkout.
4. A notificação é validada pelo secret de Webhooks (`x-signature` + `x-request-id`; manifesto `id:[data.id];request-id:[x-request-id];ts:[ts];`) e o recurso é reconsultado na API antes de liberar acesso.

O período de acesso segue a próxima cobrança do `preapproval`. `paused` equivale a atraso, `cancelled` mantém o período já pago e reembolso/chargeback revoga o período.

## Troca de plano (upgrade/downgrade)

A troca para quem já assina **não abre um novo checkout**: a rota autenticada `POST /api/account/plan-change` mantém a mesma assinatura e a mesma periodicidade (mensal ↔ anual não muda junto).

- **Entre planos pagos** (Proteção Plus ↔ Família Pet): a rota altera o valor com `PUT /preapproval/{id}` e grava o plano agendado em `BillingSubscription` (`pendingPlanId`, intervalo, preço e data efetiva = próxima cobrança). O plano atual continua valendo até lá; na cobrança aprovada correspondente, o webhook aplica o snapshot agendado, limpa os campos pendentes e as renovações seguintes mantêm o novo plano. Não há cobrança proporcional nem assinatura duplicada. Repetir a troca antes da vigência substitui o agendamento.
- **Para o Essencial**: a rota cancela as cobranças futuras (`status: cancelled`). Como o cancelamento no provedor é definitivo, não há desfazer pela interface: para voltar a um plano pago, o tutor assina novamente após o período pago terminar. Até `paidUntil`, o acesso pago é mantido e, depois, a conta volta ao Essencial sem apagar pets, QR Codes ou histórico.
- Assinatura `paused` não aceita troca de valor e `cancelled` não pode ser alterada: nesses casos a rota responde `409` orientando reativação/assinatura pelo portal do Mercado Pago.
- A ordem comercial é a do catálogo: Essencial é o padrão e os planos pagos seguem `sortOrder` crescente (upgrade sobe a ordem, downgrade desce).

## Preparação e teste

1. Em uma cópia isolada, faça backup e execute `npm run db:migrate -- 20261211_freemium_offers` depois da migração da Fase 1, `npm run db:migrate -- 20261224_plan_changes` para os campos de plano agendado em `BillingSubscription` e `npm run db:migrate -- 20261224_referral_links_affiliates` para o responsável do parceiro e as comissões.
2. Execute `npm run db:seed-plans` para inicializar o catálogo e confirme preço ativo por periodicidade em **Admin → Planos e permissões**. Os links fixos de checkout mensal/anual (nessa tela ou em **Admin → Documentos legais e oferta**) são legados e opcionais, usados apenas sem o catálogo dinâmico; não são necessários para o checkout do Mercado Pago gerado ao assinar.
3. Reenvie um evento de teste do Mercado Pago. Confira o vínculo, o plano, o período pago e o histórico no Clube. Valide também o titular com e-mail confirmado e o painel de compras.
4. Com o Resend configurado em **Admin → Integrações**, use `FREEMIUM_PREVIEW_ENABLED=true` para validar o cadastro, a consulta do plano e a comparação. Na landing, visitantes sem sessão são levados ao cadastro e quem já está logado assina direto pelo checkout dinâmico; na área do tutor, o botão fica disponível para quem ainda não tem assinatura vigente (inclusive vencida, para renovar), sem exigir código de indicação. Teste também upgrade/downgrade e o downgrade para o Essencial a partir de cada plano pago. O gerenciamento da assinatura abre o portal do Mercado Pago.

O período de acesso segue a próxima cobrança confirmada em um evento de pagamento. Cancelar mantém o período pago, e reembolso ou chargeback da cobrança vigente revoga o acesso premium. Uma conta freemium volta ao Essencial e mantém os pets, QR Codes, anexos e demais registros. O vínculo e a regra de acesso das contas legadas seguem a política anterior.

## Indicação entre tutores

- Cada tutor tem um `ReferralCode` (formato `NP-XXXXXX`) e uma URL compartilhável (`/cadastro?ref=NP-XXXXXX`), visíveis em **Conta → Indicações**, com copiar link/compartilhar.
- O vínculo é **único e permanente** (`src/lib/referral-link.ts`): vale um código de tutor **ou** de parceiro por conta, criado no cadastro pela URL, ao informar o código manualmente (em Planos ou `POST /api/account/referral-link`) ou no checkout. Depois de vinculado, o campo fica somente leitura e outro código retorna `409`; o tutor nunca remove — só o admin corrige, com motivo e auditoria (`POST /api/admin/affiliates/referral-link`). Autoindicação é recusada.
- Código de tutor: após o pagamento aprovado, indicador e indicado recebem 30 dias do plano comprado via `PlanGrant`.
- Código de parceiro: a conta fica atribuída ao parceiro (atribuição first-touch) e a primeira cobrança aprovada gera uma `PartnerCommission` pendente no percentual configurado do programa de afiliados (`affiliateFirstPercent`), com snapshot de valor/percentual. O repasse é manual no painel (**Admin → Afiliados → Comissões**).
- Reembolso/chargeback revoga as concessões (`reversed`) e estorna a comissão do parceiro.
- Os registros de indicação e comissão entram na política de privacidade e no export do titular.

## Conciliação e reprocessamento

Use a exportação em **Admin → Assinaturas** e o relatório de assinaturas do Mercado Pago para comparar status, vínculo e vencimento. O histórico mostrado ao tutor registra os eventos associados automaticamente. Quando o webhook informa o preço da oferta em BRL, a área do tutor mostra a diferença entre o valor registrado e o preço atual do catálogo, se houver.

Para um evento ausente ou rejeitado, confira a assinatura, a versão do webhook e os logs da aplicação. Corrija a configuração e reenvie a notificação original pelo painel do Mercado Pago. A assinatura e o registro do evento são gravados na mesma transação, e eventos já registrados retornam `duplicate`. Para compras com e-mail diferente do cadastro, use o ajuste de vínculo existente em **Admin → Assinaturas** após conferir a titularidade. A interface administrativa não altera vencimento, preço ou status no Mercado Pago; a única alteração feita pelo Clube é a troca de plano iniciada pelo próprio tutor em `POST /api/account/plan-change`.

O ensaio local usa uma base sintética. A validação com assinaturas e notificações reais depende da configuração e do ambiente de teste do provedor.

[Documentação de Assinaturas do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/landing) · [Webhooks](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
