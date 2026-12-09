import "dotenv/config";
import Database from "better-sqlite3";
import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { vaccinationUploadDir } from "../src/lib/vaccination-attachment";

function databasePath() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  if (!url.startsWith("file:")) {
    throw new Error("Este backup suporta apenas DATABASE_URL com arquivo SQLite (file:...).");
  }
  const raw = url.slice("file:".length);
  return path.resolve(process.cwd(), raw);
}

function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

async function pruneOldBackups(directory: string, keep: number) {
  const entries = await readdir(directory).catch(() => [] as string[]);
  const names = entries.filter((name) => name.startsWith("clube-")).sort();
  const removed: string[] = [];
  while (names.length > keep) {
    const name = names.shift();
    if (!name) break;
    await rm(path.join(directory, name), { recursive: true, force: true });
    removed.push(name);
  }
  return removed;
}

async function main() {
  const source = databasePath();
  const info = await stat(source).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`Banco não encontrado em ${source}.`);
  }

  const directory = path.resolve(process.cwd(), process.env.BACKUP_DIR?.trim() || "backups");
  await mkdir(directory, { recursive: true, mode: 0o700 });

  const stamp = timestamp();
  const databaseFile = path.join(directory, `clube-${stamp}.db`);
  const db = new Database(source, { readonly: true, fileMustExist: true });
  try {
    await db.backup(databaseFile);
  } finally {
    db.close();
  }

  const check = new Database(databaseFile, { readonly: true, fileMustExist: true });
  let integrity = "desconhecida";
  try {
    const row = check.prepare("PRAGMA quick_check").get() as Record<string, unknown> | undefined;
    integrity = String(Object.values(row ?? {})[0] ?? "desconhecida");
  } finally {
    check.close();
  }
  if (integrity !== "ok") {
    throw new Error(`A cópia do banco falhou na verificação: ${integrity}.`);
  }

  const sizeMb = (info.size / (1024 * 1024)).toFixed(2);
  console.log(`Banco copiado para ${databaseFile} (${sizeMb} MB, quick_check: ok).`);

  if (process.env.BACKUP_INCLUDE_UPLOADS !== "false") {
    const uploads = vaccinationUploadDir();
    const uploadsInfo = await stat(uploads).catch(() => null);
    if (uploadsInfo?.isDirectory()) {
      const destination = path.join(directory, `uploads-${stamp}`);
      await cp(uploads, destination, { recursive: true, force: true });
      console.log(`Anexos copiados para ${destination}.`);
    } else {
      console.log("Pasta de anexos inexistente; nada a copiar.");
    }
  }

  const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14) || 14);
  const removed = await pruneOldBackups(directory, keep);
  if (removed.length) console.log(`Backups antigos removidos: ${removed.join(", ")}.`);
  console.log(`Retenção aplicada: ${keep} cópias em ${directory}.`);
}

main().catch((error) => {
  console.error("Falha no backup:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
