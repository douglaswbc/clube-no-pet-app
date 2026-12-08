const { createHash, randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || process.argv.length !== 3) {
    throw new Error("Uso: npm run account:setup-code -- email@exemplo.com");
  }

  const prisma = new PrismaClient();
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
