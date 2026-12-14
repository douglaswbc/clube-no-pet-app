# Tags inteligentes e produtos

## Conceito

A tag física (colar, plaqueta, adesivo) carrega um link com um **token público** opaco. O QR Code e o chip NFC apontam para `/tag/<token>`. O **código de ativação** é separado do token e só existe em texto no momento da geração do lote; o banco guarda apenas seu hash.

- Token público: identifica a tag e pode aparecer impresso.
- Código de ativação: comprova posse na ativação e é descartável.
- Vínculo: associa a tag ao pet do titular autenticado.

## Modelos

| Modelo | Função |
| --- | --- |
| `TagBatch` | Lote de produção: nome, tipo, notas, autor e parceiro opcional. |
| `Tag` | Tag individual: token único, hash do código, status, pet, titular, datas e parceiro de origem. |
| `TagEvent` | Histórico: ativação, vínculo, desvínculo, bloqueio, substituição, transferência e atribuição. |
| `Product` | Catálogo de produtos físicos, digitais ou serviços (sem estoque/pedidos nesta versão). |

## Ciclo de vida

```text
generated → in_production → available → distributed → sold → activated → linked
                                                                    ↘ blocked / replaced / revoked
```

- `activated` e `linked` podem voltar para `activated` ao desvincular.
- Estados finais (`blocked`, `replaced`, `revoked`) não podem ser reativados.
- A verificação de transição fica em `src/lib/tags.ts` (`canTransitionTagStatus`).
- Cada mudança relevante gera `TagEvent`, com ator (`admin`, `user`, `system`) e resumo.

## Ativação pelo tutor

Fluxo em `src/lib/tag-activation.ts`, chamado por `POST /api/account/tags`:

1. O pet precisa pertencer ao titular autenticado.
2. O código é transformado em hash e localizado.
3. A tag não pode pertencer a outra conta nem estar bloqueada/substituída/revogada.
4. O claim é um `updateMany` condicional dentro de transação: só uma conta consegue vincular ao mesmo tempo.
5. O evento de vínculo é registrado; na primeira ativação, a origem first-touch (campanha, código, parceiro) é gravada em `TagEvent.metadata` sem dados pessoais.

O tutor também pode desvincular, bloquear ou solicitar substituição em `PATCH /api/account/tags/[id]`, sempre com a tag do próprio titular.

## Compatibilidade de QR e NFC

- O link gravado na tag é imutável depois de fabricado.
- `/tag/[token]` resolve a tag no servidor: se vinculada, redireciona para `/encontrado/[recoveryToken]`; se neutra, bloqueada ou revogada, mostra página sem dados pessoais.
- Nunca regenere tokens existentes nem altere o formato da URL por causa de mudança de domínio. O domínio antigo deve redirecionar enquanto houver tags emitidas (ver [MIGRACAO-DE-DOMINIO.md](MIGRACAO-DE-DOMINIO.md)).
- O `recoveryToken` pode ser desativado pelo tutor; nesse caso o QR deixa de abrir a identificação, mas a tag física permanece registrada.

## Administração

Permissões: `tags.read`, `tags.write`, `products.read`, `products.write`.

- `/admin/tags`: criar lote (até 200 tags por vez), consultar, filtrar, mudar status com motivo, vincular/transferir/substituir com e-mail do titular e ID do pet.
- Exportação CSV: inclui token e URL pública, **nunca** o código de ativação.
- Impressão: `/admin/tags/imprimir` e SVG por tag em `/api/admin/tags/[id]/qr`.
- Produtos: catálogo em `/admin/produtos`; não há checkout, estoque ou pedidos.

## Regras de segurança

- Código de ativação nunca é exibido novamente após a geração.
- A tag não é reutilizada; substituições preservam o histórico.
- O token público não autoriza alteração.
- Transferência entre titulares é assistida por administrador, com motivo e auditoria.
- O parceiro/distribuidor não recebe dados pessoais do tutor pela tag.

## Testes

- `src/lib/tags.test.ts`: token, código, hash e transições.
- `src/lib/database.integration.test.ts`: ativação simultânea, titularidade do pet e preservação da tag após exclusão da conta.
- E2E: redirecionamento `/tag/<token>` → `/encontrado/<recoveryToken>`.

## Pendências

- Leitura física de QR/NFC em dispositivo real.
- Checkout, pedidos, estoque e logística.
- Área do parceiro para acompanhar distribuição.
