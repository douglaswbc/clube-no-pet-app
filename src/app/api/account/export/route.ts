import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { persistentRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para acessar seus dados." }, { status: 401 });

  const limit = await persistentRateLimit(`account-export:${user.id}`, 3, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas exportações em pouco tempo. Aguarde antes de tentar novamente." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter), "Cache-Control": "no-store" } }
    );
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    select: {
      id: true,
      email: true,
      nome: true,
      createdAt: true,
      termsAcceptedAt: true,
      termsVersion: true,
      whatsappPhone: true,
      whatsappOptInAt: true,
      whatsappOptOutAt: true,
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
      notificationPreferences: {
        select: { category: true, channel: true, enabled: true, source: true, updatedAt: true },
        orderBy: [{ category: "asc" }, { channel: "asc" }],
      },
      notifications: {
        select: { category: true, kind: true, title: true, body: true, url: true, readAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 500,
      },
      tags: {
        select: { publicToken: true, kind: true, status: true, activatedAt: true, linkedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      benefitRedemptions: {
        select: { code: true, status: true, redeemedAt: true },
        orderBy: { redeemedAt: "desc" },
      },
      acquisitionLeads: {
        select: { source: true, medium: true, code: true, landingPath: true, signupAt: true },
        orderBy: { signupAt: "desc" },
      },
      referralCode: { select: { code: true, active: true, createdAt: true } },
      referralsMade: {
        select: { status: true, qualifiedAt: true, rewardedAt: true, reversedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      referralsReceived: {
        select: { status: true, qualifiedAt: true, rewardedAt: true, reversedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      referralRewards: {
        select: { createdAt: true, revokedAt: true, planGrant: { select: { planId: true, expiresAt: true, reason: true } } },
        orderBy: { createdAt: "desc" },
      },
      billingIntents: {
        select: { planId: true, interval: true, referralCode: true, provider: true, createdAt: true, consumedAt: true },
        orderBy: { createdAt: "desc" },
      },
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
      termos: {
        aceitosEm: account.termsAcceptedAt,
        versao: account.termsVersion,
      },
      whatsapp: {
        telefone: account.whatsappPhone,
        optInEm: account.whatsappOptInAt,
        optOutEm: account.whatsappOptOutAt,
      },
    },
    pets: account.pets.map((pet) => ({
      ...pet,
      vaccinations: pet.vaccinations.map(({ attachmentPath, ...vaccination }) => ({
        ...vaccination,
        hasAttachment: Boolean(attachmentPath),
      })),
    })),
    checklist: account.checklistProgress,
    favoritos: account.favoriteRecipes,
    dispositivosDeNotificacao: account.pushSubscriptions,
    preferenciasDeNotificacao: account.notificationPreferences,
    avisosInternos: account.notifications,
    tags: account.tags,
    beneficiosResgatados: account.benefitRedemptions,
    origemDeAquisicao: account.acquisitionLeads,
    indicacao: {
      codigo: account.referralCode,
      indicacoesFeitas: account.referralsMade,
      indicacoesRecebidas: account.referralsReceived,
      recompensas: account.referralRewards,
    },
    intencoesDeCheckout: account.billingIntents,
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
