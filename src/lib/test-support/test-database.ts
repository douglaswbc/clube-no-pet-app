import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Cria um banco SQLite temporário e isolado para testes de integração, com o
 * esquema Prisma aplicado. Nunca toca no banco de desenvolvimento.
 *
 * Deve ser chamado antes de importar módulos que leem `DATABASE_URL`
 * (por exemplo `@/lib/prisma`), normalmente no topo do arquivo de teste.
 */
export function setupTestDatabase() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "clube-no-pet-test-"));
  const databaseUrl = "file:" + path.join(directory, "test.db").replace(/\\/g, "/");

  execSync("npx prisma db push", {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });

  process.env.DATABASE_URL = databaseUrl;
  process.env.VACCINATION_UPLOAD_DIR = path.join(directory, "uploads");

  return {
    directory,
    databaseUrl,
    cleanup() {
      rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
