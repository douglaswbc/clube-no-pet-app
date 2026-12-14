import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { accountEmailSchema } from "@/lib/account-form";
import { hotmartProvider } from "@/lib/hotmart";
import { requiresPaidSubscription, resolveMembership } from "@/lib/membership";
import { issuePasswordSetupCode } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { adminDate, adminDateRange } from "@/lib/admin-filters";
import { adminUserPlans } from "@/lib/admin-user-plans";

const manualRegistration = z.object({
  nome: z.string("Informe o nome do usuário.").trim().min(1, "Informe o nome do usuário.").max(100, "Use até 100 caracteres no nome."),
  email: accountEmailSchema,
});

const accessOverrides = ["automatic", "allowed", "blocked"];

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("users.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const search = params.get("q")?.trim().slice(0, 120);
  const accessParam = params.get("access");
  const access = accessOverrides.includes(accessParam ?? "") ? accessParam : null;
  const needsPassword = params.get("needsPassword") === "1";
  const withoutPets = params.get("hasPets") === "0";
  const withoutPush = params.get("hasPush") === "0";
  const from=params.get("from")||"";const to=params.get("to")||"";const planId=params.get("plan")||"";
  if(!adminDate.safeParse(from).success||!adminDate.safeParse(to).success||(from&&to&&from>to)||planId.length>100)return NextResponse.json({error:"Confira os filtros e as datas de cadastro."},{status:400});

  const where: Prisma.UserWhereInput = {
    createdAt:adminDateRange(from,to),
    ...(search ? { OR: [{ email: { contains: search } }, { nome: { contains: search } }] } : {}),
    ...(access ? { accessOverride: access } : {}),
    ...(needsPassword ? { passwordHash: null } : {}),
    ...(withoutPets ? { pets: { none: {} } } : {}),
    ...(withoutPush ? { pushSubscriptions: { none: {} } } : {}),
  };
  if(planId){
    const candidates=await prisma.user.findMany({where,select:{id:true,email:true,legacyMember:true}});
    const resolved=await adminUserPlans(candidates);
    where.id={in:candidates.filter(user=>resolved.access.get(user.id)?.plan.id===planId).map(user=>user.id)};
  }

  const { users, pagination } = await prisma.$transaction(async (tx) => {
    const total = await tx.user.count({ where });
    const pagination = adminPagination(total, params.get("page"));
    const users = await tx.user.findMany({
      where,
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        email: true,
        nome: true,
        accessOverride: true,
        createdAt: true,
        passwordHash: true,
        legacyMember: true,
      planGrants: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, take: 1, select: { id: true } },
        _count: { select: { pets: true, pushSubscriptions: true } },
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { lastSeenAt: "desc" },
          take: 1,
          select: { lastSeenAt: true },
        },
      },
    });
    return { users, pagination };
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
  const resolvedPlans=await adminUserPlans(users);

  return NextResponse.json({
    users: users.map(({ passwordHash, sessions, _count, ...user }) => {
      const userSubscriptions = byEmail.get(user.email) ?? [];
      return {
        ...user,
        needsPassword: passwordHash === null,
        lastAccessAt: sessions[0]?.lastSeenAt ?? null,
        petsCount: _count.pets,
        pushDevices: _count.pushSubscriptions,
        planName:resolvedPlans.access.get(user.id)?.plan.name,
        planSource:resolvedPlans.access.get(user.id)?.sourceLabel,
        membership: resolveMembership(user.accessOverride, userSubscriptions, new Date(), requirePaid, user.legacyMember, user.planGrants.length > 0),
      };
    }),
    ...pagination,
    plans:resolvedPlans.plans,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("users.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const parsed = manualRegistration.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { setupCode, data } = issuePasswordSetupCode();
  try {
    const user = await prisma.user.create({
      data: { ...parsed.data, ...data, accessCode: "", accessOverride: "allowed" },
      select: { id: true, nome: true, email: true },
    });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "user_created",
      targetType: "user",
      targetId: user.id,
      summary: `Cadastrou ${user.email} com acesso liberado manualmente.`,
    });
    return NextResponse.json({ ...user, setupCode, expiresAt: data.passwordSetupExpiresAt }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Já existe uma conta com esse e-mail. Busque o cadastro para gerenciar o acesso." }, { status: 409 });
    }
    console.error("Falha ao cadastrar usuário pelo painel.");
    return NextResponse.json({ error: "Não foi possível cadastrar o usuário. Tente novamente." }, { status: 500 });
  }
}
