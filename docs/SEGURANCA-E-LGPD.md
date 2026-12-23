# Segurança, LGPD e limites operacionais

Este documento registra o que já está implementado no repositório e o que depende de configuração externa antes de produção. Ele complementa `docs/ADMIN.md` e a Política de Privacidade publicada.

## Cabeçalhos e transporte

- `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` e HSTS (`Strict-Transport-Security`) são enviados por `next.config.ts`.
- Em produção, cookies de sessão usam `HttpOnly` e `Secure`. O cookie de sessão do tutor usa `SameSite=Lax`; o cookie administrativo usa `SameSite=Strict`.
- O app deve rodar atrás de HTTPS. Sem HTTPS, push, cookies `Secure` e geolocalização não funcionam corretamente.

## Sessão, autorização e CSRF

- Toda leitura/alteração de dados pessoais usa a sessão do servidor. `userId`, `petId`, `partnerId` e `benefitId` enviados pelo cliente são sempre verificados contra o titular autenticado.
- APIs administrativas exigem sessão administrativa e permissão específica (`partners.read`, `benefits.write`, `affiliates.read`, etc.).
- Mutações administrativas usam JSON com `Content-Type: application/json` e cookies `SameSite=Strict`; isso reduz o risco de CSRF em navegadores modernos. Além disso, `src/proxy.ts` bloqueia métodos que alteram dados quando `Origin`/`Sec-Fetch-Site` indicam outra origem (`src/lib/request-origin.ts`). Webhooks e cron não enviam `Origin` e continuam autenticados por segredo próprio. Não há token CSRF separado — uma mudança para cookies cross-site exigiria adicionar um.
- Login, cadastro, verificação de e-mail, redefinição de senha, código por e-mail, login administrativo e exportação de dados têm limite por IP e/ou e-mail (`src/lib/rate-limit.ts`). Os contadores de autenticação são persistidos em `RateLimitBucket` e sobrevivem a reinícios; sem banco acessível há fallback em memória. Em múltiplas instâncias, o banco compartilhado mantém o limite entre elas.

## Uploads

- Anexos de vacina aceitam apenas PDF, JPG, PNG e WebP, com limite de 5 MB por arquivo. O `Content-Length` é conferido antes de ler o corpo em memória.
- O tipo real é identificado pelos bytes (magic bytes), não pelo `Content-Type` declarado; a extensão gravada deriva do conteúdo detectado.
- O nome do arquivo é gerado no servidor (UUID) e o armazenamento usa diretório controlado (`VACCINATION_UPLOAD_DIR`), criado com permissão `0700`; os arquivos são gravados com `0600`.
- O upload tem limite por conta (20/h) e cota de armazenamento por plano, verificada inclusive para contas legadas.
- A leitura exige sessão do titular do pet; o arquivo não é servido por caminho público. PDFs e tipos genéricos são servidos como `attachment`, com `nosniff`, `Content-Security-Policy: sandbox` e `X-Robots-Tag: noindex`.
- Fotos de pets são reduzidas e recodificadas no navegador antes do envio (JPEG em canvas), o que descarta metadados EXIF do arquivo original; o servidor aceita apenas data URL `image/jpeg|png|webp`.
- Para imagens enviadas como anexo, a remoção de metadados e a varredura por antivírus dependem de ferramenta externa e seguem como pendência.
- A cota de armazenamento é verificada antes de concluir o upload; arquivos residuais são removidos em caso de falha.

## Dados pessoais e LGPD

- Minimização: páginas públicas de QR/NFC não expõem e-mail, endereço residencial nem coordenadas sem ação explícita do visitante. Contato do tutor, ficha de emergência, vacinas e observações só aparecem quando o tutor ativa cada bloco (`recoveryShare*`), e o contato do tutor é opt-in por padrão desmarcado.
- O tutor consulta e atualiza o nome da conta em **Conta → Seus dados** (`PATCH /api/account/profile`), exporta os próprios dados e exclui a conta. A troca de e-mail exige verificação do novo endereço e está documentada como pendência.
- A exportação inclui cadastro, pets e tutores, saúde, assinatura, termos aceitos, WhatsApp, preferências e avisos, tags, benefícios, atribuição e sessões, com limite de 3 por hora.
- Localizações de avistamento são opcionais, exigem ação explícita e podem ser excluídas pelo tutor.
- Retenção de acessos/localizações do QR Code é configurável (`SIGHTING_RETENTION_DAYS`) e o expurgo roda em `npm run db:prune` ou no cron autenticado `/api/cron/prune`.
- Retenção das origens de aquisição (UTMs e código de indicação) é configurável em **Admin → Documentos legais e oferta → Configurações do sistema** (`ATTRIBUTION_RETENTION_DAYS` como fallback). O expurgo remove `AcquisitionLead` além do prazo sem apagar campanhas, parceiros ou benefícios.
- O expurgo também remove histórico de notificações com mais de 365 dias, caixa de avisos interna com mais de 180 dias, sessões administrativas antigas, códigos de recuperação usados, eventos de tag, resgates de benefícios e contadores de tentativas expirados. O telefone de WhatsApp permanece até o tutor remover o consentimento.
- O tutor pode exportar os próprios dados em **Conta → Privacidade e dados** e excluir a conta.
- Atribuição de campanha descarta valores que pareçam e-mail, telefone ou documento e nunca é compartilhada com o parceiro em nível individual (ver `docs/ATRIBUICAO.md`).
- Backups locais (`backups/`) e anexos não são versionados. Devem ser protegidos por permissão de sistema de arquivos e política de retenção (padrão de 14 dias no script).

## Notificações e WhatsApp

- Preferências por categoria/canal ficam em `NotificationPreference`; segurança é sempre ativa e marketing é opt-in. Avisos essenciais não podem ser desativados por configuração comercial.
- Push depende de chaves VAPID válidas e de inscrição do navegador.
- WhatsApp só é enviado pela API oficial da Meta, com o canal habilitado, token, número e templates aprovados. As credenciais são configuradas em **Admin → Integrações** e ficam cifradas (AES-256-GCM) em `IntegrationCredential`. Variáveis `WHATSAPP_*` de ambiente são fallback legado e não devem ser usadas em novas instalações. Sem essa configuração, o canal fica apenas registrado como preferência.
- O tutor registra consentimento explícito e telefone em `/api/account/whatsapp`; o opt-out remove os dois e prevalece sobre as preferências de categoria.
- Marketing por WhatsApp exige consentimento específico e template aprovado; o envio promocional não é automático e não entra na comunicação em massa.
- Cada tentativa é registrada em `NotificationLog` com canal, categoria, tipo, status, tentativas, erro, custo e destinatário mascarado. Chaves de idempotência impedem duplicidade, há limite diário por canal e o orçamento mensal de WhatsApp é verificado antes do envio. A central administrativa não retorna o corpo integral nem coordenadas.
- Mensagens de WhatsApp usam apenas template aprovado e parâmetros definidos pelo evento; coordenadas não são enviadas.
- Pendência do canal: confirmação de entrega/leitura por webhook depende do relatório da plataforma oficial. O campo `deliveredAt` existe, mas o evento externo não é simulado.

## Pendências antes de produção

- Integrar antivírus e, se necessário, armazenamento externo (S3/R2) para anexos.
- Remover metadados de imagens de anexo (EXIF) com ferramenta dedicada.
- Revisar CSP para os domínios reais de checkout, imagens e provedores usados; hoje há `'unsafe-inline'` para estilos.
- Habilitar `/parceiro` apenas com autenticação própria, escopo mínimo e auditoria.
- Implementar troca de e-mail com verificação do novo endereço e histórico de consentimentos.
- Executar revisão OWASP ASVS básica com ambiente de homologação e dados reais autorizados.
- Validar acessibilidade e performance em dispositivo real, incluindo telas a partir de 320 px.
