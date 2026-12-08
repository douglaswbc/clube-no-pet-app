import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { z } from "zod";
import { accountEmailSchema } from "@/lib/account-form";
import { hotmartProvider } from "@/lib/hotmart";
import { resolveMembership } from "@/lib/membership";
import { issuePasswordSetupCode } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const manualRegistration = z.object({
  nome: z.string("Informe o nome do usuário.").trim().min(1, "Informe o nome do usuário.").max(100, "Use até 100 caracteres no nome."),
  email: accountEmailSchema,
});

export async function GET(request: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 120);
  const where = search ? { OR: [{ email: { contains: search } }, { nome: { contains: search } }] } : {};
  const { users, pagination } = await prisma.$transaction(async (tx) => {
    const total = await tx.user.count({ where });
    const pagination = adminPagination(total, request.nextUrl.searchParams.get("page"));
    const users = await tx.user.findMany({
      where,
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, email: true, nome: true, accessOverride: true, createdAt: true, passwordHash: true },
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

  return NextResponse.json({
    users: users.map(({ passwordHash, ...user }) => {
      const subscriptions = byEmail.get(user.email) ?? [];
      return { ...user, needsPassword: passwordHash === null, membership: resolveMembership(user.accessOverride, subscriptions) };
    }),
    ...pagination,
  });
}

export async function POST(request: NextRequest) {
  if (!(await getAdminSession())) {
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
