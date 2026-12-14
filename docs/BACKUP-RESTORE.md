# Backup e restauração

## O que é copiado

`npm run db:backup` (`scripts/backup.ts`):

1. Copia o SQLite de forma consistente usando a API de backup do `better-sqlite3`.
2. Valida a cópia com `PRAGMA quick_check`.
3. Copia a pasta de anexos de vacinas (`VACCINATION_UPLOAD_DIR`) para `uploads-<timestamp>`, salvo se `BACKUP_INCLUDE_UPLOADS=false`.
4. Remove cópias mais antigas que `BACKUP_RETENTION_DAYS` (padrão 14) e pastas `uploads-*` correspondentes.

Destino: `BACKUP_DIR` (padrão `backups`). Nunca versionar backups.

## Requisitos de proteção

- Diretório com permissão restrita (`0700`) para o usuário do serviço.
- Cópia externa à VPS (rsync/objeto criptografado).
- Backups contêm dados pessoais: trate como produção.
- Não restaure sobre o banco em uso.

## Criar e conferir

```bash
npm run db:backup
```

Saída esperada: arquivo `clube-<timestamp>.db`, pasta `uploads-<timestamp>` e `quick_check: ok` (quando exibido pelo script).

Confira manualmente:

```bash
sqlite3 -readonly /var/backups/clube-no-pet/clube-<timestamp>.db "PRAGMA quick_check;"
sqlite3 -readonly /var/backups/clube-no-pet/clube-<timestamp>.db "SELECT COUNT(*) FROM User;"
```

## Restaurar em ambiente isolado

Sempre valide em uma cópia separada antes de qualquer restauração real.

1. Pare o serviço e os crons que escrevem no banco.
2. Preserve o banco atual (renomeie, não exclua):
   ```bash
   mv /srv/clube-no-pet/data/clube.db /srv/clube-no-pet/data/clube.db.antes-da-restauracao
   ```
3. Copie o backup e os anexos:
   ```bash
   cp /var/backups/clube-no-pet/clube-<timestamp>.db /srv/clube-no-pet/data/clube.db
   rsync -a /var/backups/clube-no-pet/uploads-<timestamp>/ /var/lib/clube-no-pet/vaccinations/
   chown -R clube:clube /srv/clube-no-pet/data /var/lib/clube-no-pet/vaccinations
   chmod 700 /var/lib/clube-no-pet/vaccinations
   ```
4. Valide:
   ```bash
   sqlite3 -readonly /srv/clube-no-pet/data/clube.db "PRAGMA quick_check;"
   sqlite3 -readonly /srv/clube-no-pet/data/clube.db "PRAGMA foreign_key_check;"
   ```
5. Suba o serviço, faça login, abra um pet, a página pública de um QR existente e um anexo.
6. Reative crons e reconcilie webhooks/e-mails recebidos no intervalo.

## Restauração após migração com falha

O executor `scripts/apply-migration.ts` cria automaticamente uma cópia `pre-migracao-<id>-<timestamp>-<uuid>.db` antes de aplicar uma migração. Se a migração falhar, o banco original não é alterado; se a validação pós-migração falhar, restaure essa cópia conforme o procedimento acima.

## Rollback de código

Backup de dados não substitui rollback de código:

1. Pare o serviço.
2. Volte ao build/versão anterior.
3. Se o esquema não mudou, mantenha o banco atual.
4. Se a migração for incompatível, restaure o backup pré-migração (com autorização).
5. Reinicie e valide login, QR/NFC, uploads e push.

## Teste registrado

O procedimento de backup e restauração foi ensaiado em banco isolado na Fase 1: a cópia foi restaurada em outro arquivo e comparada com o original (registros e contagens de 18 tabelas, além de um anexo de teste), com `quick_check` e `foreign_key_check` aprovados. Uma cópia com referência inválida confirmou que o executor de migração preserva o estado anterior.

## Pendências

- Testar restauração no ambiente de produção com autorização e janela de manutenção.
- Definir cópia externa automática (hoje o script mantém cópias locais).
- Criptografia dos backups em repouso, se exigida pela política de dados.
