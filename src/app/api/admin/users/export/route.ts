import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { csvHeaders, toCsv } from "@/lib/csv";
import { hotmartProvider } from "@/lib/hotmart";
import { requiresPaidSubscription, resolveMembership } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const accessOverrides = ["automatic", "allowed", "blocked"];
const formatDateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("users.export"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const search = params.get("q")?.trim().slice(0, 120);
  const accessParam = params.get("access");
  const access = accessOverrides.includes(accessParam ?? "") ? accessParam : null;
  const where: Prisma.UserWhereInput = {
    ...(search ? { OR: [{ email: { contains: search } }, { nome: { contains: search } }] } : {}),
    ...(access ? { accessOverride: access } : {}),
    ...(params.get("needsPassword") === "1" ? { passwordHash: null } : {}),
    ...(params.get("hasPets") === "0" ? { pets: { none: {} } } : {}),
    ...(params.get("hasPush") === "0" ? { pushSubscriptions: { none: {} } } : {}),
  };

  const users = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 5000,
    select: {
      email: true,
      nome: true,
      accessOverride: true,
      createdAt: true,
      _count: { select: { pets: true, pushSubscriptions: true } },
      sessions: {
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { lastSeenAt: "desc" },
        take: 1,
        select: { lastSeenAt: true },
      },
    },
  });

  const subscriptions = await prisma.billingSubscription.findMany({
    where: { provider: hotmartProvider, email: { in: users.map(({ email }) => email) } },
    select: { email: true, status: true, paidUntil: true },
  });
  const byEmail = new Map<string, typeof subscriptions>();
  for (const subscription of subscriptions) {
    if (!subscription.email) continue;
    const list = byEmail.get(subscription.email) ?? [];
    list.push(subscription);
    byEmail.set(subscription.email, list);
  }

  const requirePaid = await requiresPaidSubscription();
  const rows = [
    ["Nome", "E-mail", "Acesso", "Cadastro", "Último acesso", "Pets", "Dispositivos push", "Assinatura"],
    ...users.map((user) => {
      const membership = resolveMembership(user.accessOverride, byEmail.get(user.email) ?? [], new Date(), requirePaid);
      return [
        user.nome,
        user.email,
        user.accessOverride === "allowed" ? "Liberado manualmente" : user.accessOverride === "blocked" ? "Suspenso" : "Automático",
        formatDateTime.format(user.createdAt),
        user.sessions[0]?.lastSeenAt ? formatDateTime.format(user.sessions[0].lastSeenAt) : "Nunca",
        user._count.pets,
        user._count.pushSubscriptions,
        membership.label,
      ];
    }),
  ];

  return new NextResponse(`\uFEFF${toCsv(rows)}`, {
    headers: csvHeaders("usuarios-clube-no-pet.csv"),
  });
}
