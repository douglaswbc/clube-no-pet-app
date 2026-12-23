# Migração para o domínio definitivo

Este guia descreve como mover o Clube Nó Pet do domínio provisório para o domínio definitivo sem quebrar QR Codes, links NFC, sessões, notificações e integrações. O domínio final **ainda não foi definido** e não deve ser inventado no código ou na documentação.

## Princípios

- A URL pública é uma configuração operacional, não um valor fixo no código. A fonte principal é `LegalSettings.siteUrl` (**Admin → Documentos legais e oferta → Configurações do sistema**); `NEXT_PUBLIC_SITE_URL` é o fallback de ambiente.
- Metadados, canonical, Open Graph, sitemap, `robots.txt`, links de e-mail, QR Codes administrativos e links públicos usam `resolveSiteUrl()` (`src/lib/site.ts`).
- O domínio provisório deve continuar ativo como **redirecionador permanente** enquanto existirem tags, QR Codes ou links NFC emitidos que apontem para ele.
- Dados vinculados à origem — sessões, inscrições push, instalações PWA, permissões de geolocalização — precisam ser revalidados ou renovados no novo domínio.
- Webhooks não devem ser redirecionados de forma indiscriminada. Atualize a URL diretamente no provedor e valide a assinatura.

## 1. DNS

1. Crie os registros `A`/`AAAA` (ou `CNAME`) do novo domínio apontando para o servidor.
2. Crie também `www` se ele for aceito, decidindo qual é o host canônico (por exemplo, `www` → apex com 301).
3. Reduza o TTL antes da janela de migração (por exemplo, 300 s) para acelerar correções e rollback.
4. Mantenha o DNS do domínio provisório ativo. Ele não é substituído: ele redireciona.
5. Aguarde a propagação e confirme com `nslookup`/`dig` em mais de uma rede antes de mudar o ambiente.

## 2. HTTPS

1. Emita o certificado para o novo domínio e para `www` (Let's Encrypt ou o certificado da hospedagem).
2. Configure renovação automática e monitore o vencimento.
3. Force HTTPS e HSTS no proxy reverso. O aplicativo já envia HSTS por `next.config.ts`.
4. Confirme que o HTTP simples responde 301 para HTTPS antes de qualquer teste funcional.
5. Sem HTTPS, Web Push, cookies `Secure` e geolocalização não funcionam.

## 3. Configuração do servidor

1. Atualize o `server_name`/regra de host do proxy reverso para o novo domínio, mantendo o host antigo em uma regra separada de redirecionamento.
2. Preserve os volumes/pastas de dados persistentes:
   - banco SQLite (`DATABASE_URL`);
   - anexos de vacinação (`VACCINATION_UPLOAD_DIR`);
   - backups (`BACKUP_DIR`).
3. Não copie dados para um diretório temporário do deploy. Anexos e banco precisam sobreviver a reinícios e publicações.
4. Confirme permissões: diretório de anexos `0700`, arquivos `0600`, backup fora do controle de versão.
5. Reinicie o processo após alterar variáveis de ambiente.

## 4. Configuração de ambiente

Atualize, no servidor e no painel administrativo:

| Item | Onde configurar |
| --- | --- |
| URL pública (`siteUrl`) | Admin → Documentos legais e oferta → Configurações do sistema |
| Fallback `NEXT_PUBLIC_SITE_URL` | `.env` do servidor |
| Segredos (`JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PASSWORD`, `CRON_SECRET`) | Somente no `.env`; nunca no banco |
| Chave pública e assunto VAPID | Admin → Integrações → Web Push (`.env` como fallback) |
| Resend (API Key e remetente) | Admin → Integrações; domínio verificado no provedor |
| Links de checkout e afiliados | Admin → Planos / oferta |
| Custo e orçamento de WhatsApp | Admin → Configurações do sistema |

Regras:

- `NEXT_PUBLIC_*` é enviado ao navegador. Não use esse prefixo para segredos.
- Valores que precisam mudar sem rebuild devem ser lidos no servidor (banco) e passados por prop/API.
- Depois de alterar `siteUrl`, valide `getLegalSettings()` na página inicial, no sitemap, no `robots.txt` e nos metadados.

## 5. Atualização de integrações

- **Mercado Pago**: cadastre a nova URL `https://<novo-domínio>/api/webhooks/mercadopago` no painel do provedor, mantendo o secret de Webhooks configurado em **Admin → Integrações**. Não confie em redirecionamento do webhook antigo; a assinatura é validada no destino final. Confirme que o novo endpoint responde e é idempotente.
- **Resend/e-mail**: verifique o novo domínio (SPF, DKIM e, se aplicável, DMARC) antes de trocar o remetente. O remetente precisa pertencer ao domínio verificado.
- **WhatsApp/Meta**: se houver templates com links, atualize os parâmetros/links aprovados quando o domínio mudar.
- **Push**: o `VAPID_SUBJECT` deve usar um e-mail/URL válido do novo domínio.
- **Cron**: o agendador pode continuar chamando o host antigo durante a transição, mas o ideal é apontar para o novo host e manter `CRON_SECRET`.

## 6. Verificação de e-mails

1. Confirme SPF, DKIM e DMARC do novo domínio.
2. Envie um e-mail transacional de teste para um endereço controlado.
3. Verifique os links: eles devem ser absolutos e apontar para `siteUrl`.
4. Confira a caixa de spam e o alinhamento do remetente.
5. Só depois libere campanhas e avisos em massa.

## 7. URLs canônicas e SEO

Depois de atualizar `siteUrl`:

- `generateMetadata()` do layout raiz, da landing e das páginas legais usam o novo `metadataBase`/canonical.
- `sitemap.xml` passa a listar o novo domínio.
- `robots.txt` aponta o sitemap e o host novos, e continua bloqueando `/admin`, `/api/`, `/app`, `/login`, `/cadastro`, `/encontrado`, `/tag` e `/parceiro`.
- Open Graph usa a URL canônica nova.
- Páginas de token (`/encontrado/[token]`, `/tag/[token]`) permanecem `noindex` e não entram no sitemap.

Valide com o inspetor de URLs do buscador e com `curl -I` nas rotas públicas.

## 8. Redirecionamentos

1. No host provisório, configure 301 preservando caminho e query string:
   - `/tag/<token>` → `https://novo-dominio/tag/<token>`
   - `/encontrado/<token>` → `https://novo-dominio/encontrado/<token>`
   - demais rotas públicas → caminho equivalente no novo domínio.
2. Não redirecione `/api/*` de forma indiscriminada. Webhooks e cron devem ser atualizados no provedor, não redirecionados às cegas.
3. Redirecione apenas métodos seguros (GET/HEAD). Não aplique 301 a POST de formulário/API.
4. Mantenha o redirecionamento enquanto houver identificações emitidas dependentes do domínio antigo.
5. Teste os redirecionamentos com `curl -I` e confirme que o token chega intacto.

## 9. Validação dos QR Codes antigos

- Os QR Codes impressos guardam a URL completa no momento da emissão. Eles **não podem ser reescritos**: só continuam funcionando se o domínio antigo redirecionar corretamente.
- O token público fica em `/tag/<token>` e o redirecionamento para `/encontrado/<recoveryToken>` acontece no servidor.
- Teste com um QR Code real já emitido: aponte a câmera, confirme o redirecionamento e a página de identificação.
- Confirme que a página pública não expõe coordenadas, e-mail nem endereço sem consentimento explícito.
- Não revogue nem regenere tokens só por causa da mudança de domínio.

## 10. Validação dos links NFC

- Assim como o QR Code, o link gravado na tag NFC é imutável. O redirecionamento do domínio antigo é o que preserva a leitura.
- Teste a leitura em um dispositivo físico, com o app de NFC do sistema, tanto no domínio novo quanto via redirecionamento do antigo.
- Se a tag permitir regravar o link, a regravação é opcional e deve ser feita apenas com autorização e controle, mantendo o mesmo token.
- Registre quais lotes foram emitidos no domínio antigo para dimensionar por quanto tempo o redirecionamento precisa ficar ativo.

## 11. Validação do PWA

O PWA é vinculado à origem (protocolo + host). No novo domínio:

1. Confirme `manifest.json` com `start_url`, `scope`, ícones e cores corretos.
2. Abra o app no novo domínio e verifique a instalação.
3. Confirme que o service worker registra no escopo correto e que a atualização segura continua funcionando (aviso de nova versão + recarga após confirmação).
4. Verifique o funcionamento offline (`/offline.html`) e que caches não guardam APIs, páginas autenticadas nem dados pessoais.
5. Usuários que instalaram pelo domínio antigo precisam reinstalar/abrir pelo novo domínio. A instalação antiga continua vinculada à origem antiga.

## 12. Reativação de notificações

- **Web Push**: a inscrição é vinculada à origem. Inscrições feitas no domínio antigo não recebem push do novo domínio. Peça nova inscrição após a migração e remova endpoints inválidos.
- **Permissão de notificação/geolocalização**: o navegador trata o novo domínio como novo contexto. A permissão precisa ser concedida novamente, sempre após ação explícita.
- **Sessões**: cookies não migram entre origens. Os tutores precisam entrar novamente no novo domínio; sessões administrativas também.
- **Links de e-mail**: são gerados com `siteUrl` no momento do envio. Mensagens antigas continuam apontando para o domínio antigo e dependem do redirecionamento.
- **Central administrativa**: confirme que os envios usam o novo `siteUrl` e que o histórico não expõe tokens.

## 13. Estratégia de rollback

1. Antes da janela, faça backup do banco e da pasta de anexos (`npm run db:backup`) e guarde uma cópia externa.
2. Mantenha o serviço antigo íntegro e o DNS antigo ativo durante a validação.
3. Registre o estado anterior de `siteUrl` e das variáveis de ambiente.
4. Se algo falhar:
   - reverta `siteUrl`/`NEXT_PUBLIC_SITE_URL` para o domínio provisório;
   - reverta o proxy reverso/DNS para o host antigo;
   - restaure o banco apenas se houve alteração de dados incompatível (com autorização explícita);
   - valide página inicial, sitemap, QR/NFC, login, uploads e push.
5. Como o banco é o mesmo, evite restaurações desnecessárias: a maior parte da migração é configuração de origem, não de dados.
6. Só desative o redirecionamento do domínio antigo quando não houver mais identificações emitidas dependentes dele.

## Checklist final

- [ ] DNS e HTTPS do novo domínio validados.
- [ ] `siteUrl` atualizado no painel e `NEXT_PUBLIC_SITE_URL` no ambiente.
- [ ] Canonical, Open Graph, sitemap e `robots.txt` conferidos.
- [ ] Webhook do Mercado Pago atualizado e testado no provedor.
- [ ] Domínio de e-mail verificado e teste transacional recebido.
- [ ] QR Code antigo e link NFC antigo testados via redirecionamento.
- [ ] PWA instalado/atualizado no novo domínio.
- [ ] Push e permissões revalidados após ação explícita.
- [ ] Login, sessões, uploads, exportação e exclusão de conta testados.
- [ ] Backup e rollback documentados e acessíveis.
- [ ] Redirecionamento do domínio antigo mantido pelo prazo necessário.
