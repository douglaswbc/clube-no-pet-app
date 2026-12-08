# Orientações para agentes

## Estrutura

- `src/app/page.tsx` é a entrada da aplicação e renderiza `src/components/ClubeNoPetApp.tsx`.
- `src/app/api/` contém as rotas de sessão, pets, lembretes, checklist, favoritos, Web Push e cron.
- `src/components/tabs/` contém as telas de RG Pet, Saúde, Passeio e Petiscos. Os tipos compartilhados ficam em `src/types/app.ts` e os conteúdos estáticos em `src/data/`.
- `src/lib/` centraliza o Prisma Client, a sessão e o envio de notificações. O esquema do banco fica em `prisma/schema.prisma`, a configuração do Prisma em `prisma.config.ts` e o cliente gerado (não versionado) em `src/generated/prisma`.
- `public/` contém o manifesto, o service worker e as imagens da aplicação.

## Alterações

- Mantenha os textos da interface e a documentação do projeto em português do Brasil.
- Use os tipos e componentes existentes. Ao mudar o formato dos dados de uma API, confira também os componentes que a consomem.
- Nas rotas com dados pessoais, use a sessão do servidor e confira se o registro pertence ao usuário autenticado antes de ler ou alterar dados.
- Documente novas variáveis no `.env.example` e no README. Use o prefixo `NEXT_PUBLIC_` apenas para valores que podem ser enviados ao navegador. Preserve os segredos e o banco local fora do controle de versão.
- Para alterações em notificações, confira a aba Saúde, a rota de cron e o service worker. Preserve o fuso `America/Sao_Paulo` no cálculo dos lembretes.

## Verificação

- Instale dependências com `npm ci` para usar as versões do `package-lock.json`.
- Ao alterar o esquema Prisma, sincronize um banco de desenvolvimento com `npm run db:push` ou rode `npm run db:generate` quando só precisar atualizar o cliente. Antes de aplicar uma alteração de esquema a um banco com dados importantes, faça backup.
- Rode `npx tsc --noEmit` para verificar os tipos e `npm run build` para validar a compilação de produção quando a alteração afetar o aplicativo. Para mudanças em fluxos da interface ou nas APIs, exercite o fluxo afetado com `npm run dev`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
