import "dotenv/config";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Aplica uma migração SQL versionada de forma controlada.
 *
 * - Faz uma cópia consistente do SQLite antes de alterar o banco.
 * - Registra a migração aplicada em SchemaMigration.
 * - É idempotente: rodar novamente não reaplica o SQL.
 * - Nunca executa reset nem apaga registros existentes.
 *
 * Uso: npm run db:migrate -- 20261211_clube_no_pet_v2
 */
const migrationId = process.argv[2];

function databasePath() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  if (!url.startsWith("file:")) {
    throw new Error("Esta migração suporta apenas SQLite (DATABASE_URL=file:...).");
  }
  return path.resolve(process.cwd(), url.slice("file:".length));
}

function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function tableExists(db: Database.Database, name: string) {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

function columnExists(db: Database.Database, table: string, column: string) {
  return (db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).some(
    (row) => row.name === column
  );
}

function isApplied(db: Database.Database, migrationId: string) {
  return tableExists(db, "SchemaMigration")
    && Boolean(db.prepare('SELECT 1 FROM "SchemaMigration" WHERE id = ?').get(migrationId));
}

async function applyMigration(db: Database.Database, migrationId: string) {
  if (isApplied(db, migrationId)) {
    console.log(`Migração ${migrationId} já aplicada. Nada a fazer.`);
    return;
  }

  const alreadyPresent = migrationId === "20261211_clube_no_pet_v2"
    && (tableExists(db, "Plan") || columnExists(db, "User", "legacyMember"));
  if (alreadyPresent) {
    throw new Error("O banco contém a estrutura da versão 2 sem registro da migração. Confira o esquema e o preenchimento dos dados legados.");
  }

  const sqlFile = path.resolve(process.cwd(), "prisma", "migrations", migrationId, "migration.sql");
  const sql = await readFile(sqlFile, "utf8").catch(() => {
    throw new Error(`Arquivo de migração não encontrado: ${sqlFile}`);
  });

  const backupDir = path.resolve(process.cwd(), process.env.BACKUP_DIR?.trim() || "backups");
  await mkdir(backupDir, { recursive: true, mode: 0o700 });
  const backupFile = path.join(backupDir, `pre-migracao-${migrationId}-${timestamp()}-${randomUUID()}.db`);
  await db.backup(backupFile);
  const backup = new Database(backupFile, { readonly: true, fileMustExist: true });
  try {
    if (backup.pragma("quick_check", { simple: true }) !== "ok") {
      throw new Error("A cópia pré-migração falhou na verificação de integridade.");
    }
  } finally {
    backup.close();
  }
  console.log(`Cópia de segurança criada em ${backupFile}`);

  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      if (isApplied(db, migrationId)) return;
      const countQueries = ["User", "Pet", "BillingSubscription"].map((table) => {
        const query = db.prepare(`SELECT COUNT(*) FROM "${table}"`).pluck();
        return { table, query, expected: query.get() };
      });
      db.exec(sql);
      if (db.pragma("quick_check", { simple: true }) !== "ok") {
        throw new Error("A estrutura migrada falhou na verificação de integridade.");
      }
      if (db.prepare("PRAGMA foreign_key_check").get()) {
        throw new Error("A migração deixou referências inválidas no banco.");
      }
      for (const { table, query, expected } of countQueries) {
        if (query.get() !== expected) {
          throw new Error(`A contagem de registros de ${table} mudou durante a migração.`);
        }
      }
      db.exec(`CREATE TABLE IF NOT EXISTS "SchemaMigration" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`);
      db.prepare('INSERT INTO "SchemaMigration" (id) VALUES (?)').run(migrationId);
    }).immediate();
  } catch (error) {
    console.error("A migração falhou. O banco original permanece na cópia de segurança acima.");
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }

  console.log(`Migração ${migrationId} verificada e registrada.`);
}

async function main() {
  if (!migrationId || !/^[a-z0-9_-]+$/i.test(migrationId)) {
    throw new Error("Informe o identificador da migração. Ex.: npm run db:migrate -- 20261211_clube_no_pet_v2");
  }
  const db = new Database(databasePath(), { fileMustExist: true });
  try {
    await applyMigration(db, migrationId);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
