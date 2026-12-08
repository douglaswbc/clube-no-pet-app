import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || process.argv.length !== 3) {
    throw new Error("Uso: npm run account:setup-code -- email@exemplo.com");
  }

  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  });
  const prisma = new PrismaClient({ adapter });
  try {
    const code = randomBytes(24).toString("base64url");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const issued = await prisma.user.updateMany({
      where: { email, passwordHash: null },
      data: {
        passwordSetupHash: createHash("sha256").update(code).digest("hex"),
        passwordSetupExpiresAt: expiresAt,
      },
    });
    if (!issued.count) throw new Error("Conta antiga sem senha não encontrada.");
    console.log(`Código de uso único, válido por 24 horas: ${code}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
