import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para acessar seus dados." }, { status: 401 });

  const account = await prisma.user.findUnique({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    select: {
      id: true,
      email: true,
      nome: true,
      createdAt: true,
      pets: {
        orderBy: { createdAt: "asc" },
        include: {
          tutors: {
            select: {
              name: true,
              phone: true,
              email: true,
              role: true,
              isPrimary: true,
              shareContact: true,
            },
          },
          reminders: {
            orderBy: { createdAt: "asc" },
          },
          emergencyInfo: true,
          vaccinations: { orderBy: { createdAt: "asc" } },
          weights: { orderBy: { date: "asc" } },
          sightings: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              status: true,
              source: true,
              latitude: true,
              longitude: true,
              accuracy: true,
              locationNote: true,
              confirmedAt: true,
              createdAt: true,
              locationSharedAt: true,
              notificationSentAt: true,
            },
          },
        },
      },
      checklistProgress: { select: { itemKey: true, completed: true } },
      favoriteRecipes: { select: { recipeSlug: true } },
      pushSubscriptions: { select: { endpoint: true, createdAt: true } },
      sessions: {
        select: { userAgent: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!account) {
    return NextResponse.json({ error: "Entre novamente para exportar seus dados." }, { status: 401 });
  }

  const payload = {
    exportadoEm: new Date().toISOString(),
    aviso: "Exportação de dados pessoais do Clube Nó Pet. Não inclui senhas nem códigos de acesso.",
    conta: {
      id: account.id,
      nome: account.nome,
      email: account.email,
      criadaEm: account.createdAt,
      assinatura: user.membership,
    },
    pets: account.pets,
    checklist: account.checklistProgress,
    favoritos: account.favoriteRecipes,
    dispositivosDeNotificacao: account.pushSubscriptions,
    sessoes: account.sessions,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="clube-no-pet-dados-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
