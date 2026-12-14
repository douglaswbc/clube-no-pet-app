# Parceiros, benefícios e campanhas

## Escopo

O Clube conecta parceiros comerciais a benefícios para tutores. O parceiro **não** recebe nome, e-mail, telefone ou localização de tutores; a operação administrativa vê apenas o necessário para conceder e auditar o benefício.

## Modelos

| Modelo | Função |
| --- | --- |
| `Partner` | Parceiro: dados públicos, contato, status, categoria e código de indicação único. |
| `Benefit` | Oferta do parceiro: tipo, desconto, regras, planos elegíveis, vigência, estoque e limite por usuário. |
| `BenefitRedemption` | Resgate confirmado, com código único por titular e data. |
| `Campaign` | Campanha/afiliado por origem e mídia, opcionalmente ligada a um parceiro. |
| `AcquisitionLead` | Atribuição first-touch do cadastro: origem, mídia, campanha, parceiro, código e caminho. |

## Ciclo do parceiro

Status: `draft`, `active`, `suspended`, `archived`.

- Arquive em vez de excluir quando houver histórico: a exclusão física remove benefícios e resgates em cascata.
- Benefícios só aparecem ao tutor quando o parceiro e o benefício estão ativos.
- O código de indicação é único e usado em `/cadastro?ref=<código>`.

## Elegibilidade e resgate

Regra em `src/lib/benefit-redemption.ts`, chamada por `POST /api/benefits/[id]/redeem`:

1. Conta precisa estar ativa (assinatura/plano gratuito válidos).
2. Benefício e parceiro precisam estar ativos.
3. Respeitar início e fim de vigência.
4. Respeitar estoque (`quantityUsed < quantityTotal`).
5. `eligiblePlans`: `all` libera todos; uma lista explícita exige plano conhecido e presente na lista.
6. Respeitar `limitPerUser` contando apenas resgates `confirmed` do próprio usuário.
7. Criar o resgate e incrementar o estoque na mesma transação.

O resgate gera um código `CNP-XXXXXXXX`. O tutor vê o código; o parceiro valida o benefício sem receber dados pessoais.

## Campanhas e atribuição

- `Campaign` agrupa `utm_campaign`/origem e pode apontar para um parceiro.
- `AcquisitionLead` registra a primeira origem do cadastro (first-touch) em `src/lib/acquisition.ts`.
- `src/lib/attribution.ts` normaliza UTMs e código de indicação e **descarta** valores que pareçam e-mail, telefone ou documento.
- Na ativação de tag, a origem é copiada para `TagEvent.metadata` (apenas IDs e rótulos de campanha/parceiro).
- Regras detalhadas em [ATRIBUICAO.md](ATRIBUICAO.md).

## Administração

Permissões: `partners.read/write`, `benefits.read/write`, `affiliates.read/write`.

- `/admin/parceiros`: cadastro, edição, relatório agregado e QR do link de indicação.
- `/admin/beneficios`: cadastro, validade, estoque, planos elegíveis e acompanhamento de resgates.
- `/admin/campanhas`: campanhas por UTM, vínculo com parceiro e contagem de cadastros.
- Relatórios retornam contagens e agrupamentos, nunca PII de tutor.

## Área do parceiro

`/parceiro` permanece **desabilitada** (`noindex`, página de preparação) até existir autenticação, escopo mínimo de dados e auditoria próprios do parceiro.

## Testes

- `database.integration.test.ts`: elegibilidade por plano, vigência, estoque e limite por usuário.
- `attribution.test.ts`: normalização e descarte de PII.
- `hotmart`/`billing` não se aplicam ao resgate, mas cobrem a assinatura que dá acesso ao benefício.

## Pendências

- Nenhum parceiro, benefício ou campanha real cadastrado no banco local.
- Regras comerciais de comissão/liquidação com parceiros.
- Área autenticada do parceiro.
- Relatórios avançados (CAC/LTV/funis) enquanto não houver instrumentação first-party.
