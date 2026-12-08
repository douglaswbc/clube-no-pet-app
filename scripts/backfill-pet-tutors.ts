import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  });
  const prisma = new PrismaClient({ adapter });

  try {
    const pets = await prisma.pet.findMany({
      include: {
        user: { select: { nome: true, email: true } },
        tutors: { orderBy: { createdAt: "asc" } },
      },
    });

    let created = 0;
    let repaired = 0;

    for (const pet of pets) {
      if (pet.tutors.length === 0) {
        await prisma.petTutor.create({
          data: {
            petId: pet.id,
            userId: pet.userId,
            name: pet.user.nome,
            email: pet.user.email,
            phone: pet.emergencyPhone,
            role: "Tutor principal",
            isPrimary: true,
            shareContact: pet.recoveryShareContact,
          },
        });
        created += 1;
        continue;
      }

      const primary = pet.tutors.find((tutor) => tutor.isPrimary) ?? pet.tutors[0];
      const primaryPhone = primary.phone || pet.emergencyPhone;
      const needsPrimary = !pet.tutors.some((tutor) => tutor.isPrimary);
      const needsPhone = !primary.phone && Boolean(pet.emergencyPhone);
      const needsPetPhone = !pet.emergencyPhone && Boolean(primary.phone);

      if (needsPrimary || needsPhone || needsPetPhone) {
        await prisma.$transaction([
          prisma.petTutor.updateMany({
            where: { petId: pet.id },
            data: { isPrimary: false },
          }),
          prisma.petTutor.update({
            where: { id: primary.id },
            data: { isPrimary: true, phone: primaryPhone },
          }),
          ...(needsPetPhone
            ? [prisma.pet.update({ where: { id: pet.id }, data: { emergencyPhone: primary.phone } })]
            : []),
        ]);
        repaired += 1;
      }
    }

    console.log(`Tutores principais criados: ${created}`);
    console.log(`Pets com tutores reparados: ${repaired}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
