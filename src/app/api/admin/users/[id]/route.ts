import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { deliverAccountCode, resendConfig } from "@/lib/account-email-code";
import { hotmartProvider } from "@/lib/hotmart";
import { accessOverrides, requiresPaidSubscription, resolveMembership } from "@/lib/membership";
import { issuePasswordSetupCode } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { deleteVaccinationFiles, listUserAttachmentFiles } from "@/lib/vaccination-storage";

const reason = z.string().trim().min(10).max(300);
const settings = z.object({ accessOverride: z.enum(accessOverrides), reason });
const sessionAction = z.object({ action: z.literal("revokeSessions"), reason });
const deletion = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
const accessLabels: Record<string, string> = {
  automatic: "automático",
  allowed: "liberado manualmente",
  blocked: "suspenso",
};

function endpointHost(endpoint: string) {
  try {
    return new URL(endpoint).host;
  } catch {
    return "Dispositivo";
  }
}

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession("users.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const { id } = await context.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      nome: true,
      accessOverride: true,
      createdAt: true,
      passwordHash: true,
      legacyMember: true,
      planGrants: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, take: 1, select: { id: true } },
      termsVersion: true,
      termsAcceptedAt: true,
      emailVerifiedAt: true,
      pets: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          species: true,
          lostMode: true,
          createdAt: true,
          _count: { select: { reminders: true, vaccinations: true, weights: true } },
          reminders: {
            where: { completed: false },
            orderBy: { nextDueDate: "asc" },
            take: 5,
            select: { id: true, title: true, category: true, nextDueDate: true },
          },
        },
      },
      sessions: {
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { lastSeenAt: "desc" },
        take: 10,
        select: { id: true, userAgent: true, createdAt: true, lastSeenAt: true },
      },
      pushSubscriptions: {
        orderBy: { createdAt: "desc" },
        select: { id: true, endpoint: true, createdAt: true },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  const subscriptions = await prisma.billingSubscription.findMany({
    where: { email: user.email, provider: hotmartProvider },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      status: true,
      paidUntil: true,
      providerStatus: true,
      paymentStatus: true,
      paymentPeriodAt: true,
      eventAt: true,
      updatedAt: true,
    },
  });

  const requirePaid = await requiresPaidSubscription();
  const { passwordHash, pushSubscriptions, sessions, pets, ...account } = user;
  return NextResponse.json({
    user: {
      ...account,
      needsPassword: passwordHash === null,
      petsCount: pets.length,
      pushDevices: pushSubscriptions.length,
      membership: resolveMembership(account.accessOverride, subscriptions, new Date(), requirePaid, account.legacyMember, account.planGrants.length > 0),
    },
    pets,
    sessions,
    pushSubscriptions: pushSubscriptions.map(({ id, endpoint, createdAt }) => ({
      id,
      host: endpointHost(endpoint),
      createdAt,
    })),
    subscriptions,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("users.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const { id } = await context.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  if (user.passwordHash !== null) {
    if (!resendConfig()) {
      return NextResponse.json(
        { error: "O envio de e-mails não está configurado no servidor." },
        { status: 503 }
      );
    }
    try {
      const delivery = await deliverAccountCode(user.email, "recovery", "request");
      if (delivery.status !== "sent") {
        return NextResponse.json(
          { error: "Não foi possível enviar agora. Aguarde alguns minutos e tente novamente." },
          { status: 429 }
        );
      }
      await recordAdminAction({
        adminEmail: admin.email,
        action: "password_reset_sent",
        targetType: "user",
        targetId: user.id,
        summary: `Enviou um código de redefinição para ${user.email}.`,
      });
      return NextResponse.json({ sent: true, email: user.email }, {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      console.error("Falha ao enviar código de redefinição pelo painel.", error);
      return NextResponse.json(
        { error: "Não foi possível enviar o código de redefinição. Tente novamente." },
        { status: 502 }
      );
    }
  }

  const { setupCode, data } = issuePasswordSetupCode();
  try {
    await prisma.user.update({
      where: { id, accessOverride: "allowed", passwordHash: null },
      data,
      select: { id: true, nome: true, email: true },
    });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "setup_code_issued",
      targetType: "user",
      targetId: user.id,
      summary: `Gerou um novo código de primeiro acesso para ${user.email}.`,
    });
    return NextResponse.json({ email: user.email, setupCode, expiresAt: data.passwordSetupExpiresAt }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Atualize a lista e selecione uma conta liberada manualmente que ainda esteja sem senha." }, { status: 409 });
    }
    console.error("Falha ao reemitir código pelo painel.");
    return NextResponse.json({ error: "Não foi possível gerar o código. Tente novamente." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("users.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { id } = await context.params;
  const revoke = sessionAction.safeParse(body);
  if (revoke.success) {
    const user = await prisma.user.findUnique({ where: { id }, select: { email: true } });
    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }
    const sessions = await prisma.$transaction(async (tx) => {
      const sessions = await tx.userSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.update({
        where: { id },
        data: { sessionVersion: { increment: 1 } },
      });
      await tx.adminAuditLog.create({ data: {
      adminEmail: admin.email,
      action: "sessions_revoked",
      targetType: "user",
      targetId: id,
      summary: `Encerrou ${sessions.count} sessão(ões). Motivo: ${revoke.data.reason}`,
      } });
      return sessions;
    });
    return NextResponse.json({ ok: true, revoked: sessions.count });
  }

  const parsed = settings.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Selecione uma opção válida e informe uma justificativa de 10 a 300 caracteres." }, { status: 400 });
  }

  const previous = await prisma.user.findUnique({
    where: { id },
    select: { email: true, accessOverride: true },
  });
  if (!previous) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.user.updateMany({ where: { id, accessOverride: previous.accessOverride }, data: { accessOverride: parsed.data.accessOverride } });
    if (result.count) await tx.adminAuditLog.create({ data: {
      adminEmail: admin.email, action: "access_changed", targetType: "user", targetId: id,
      summary: `Acesso de ${accessLabels[previous.accessOverride] ?? previous.accessOverride} para ${accessLabels[parsed.data.accessOverride] ?? parsed.data.accessOverride}. Motivo: ${parsed.data.reason}`,
    } });
    return result;
  });
  if (!updated.count) {
    return NextResponse.json({ error: "O cadastro mudou. Atualize e tente novamente." }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("users.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const parsed = deletion.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Digite o e-mail do usuário para confirmar a exclusão." }, { status: 400 });
  }

  const { id } = await context.params;
  const user = await prisma.user.findUnique({ where: { id }, select: { email: true } });
  if (!user) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  if (parsed.data.email !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "O e-mail informado difere do e-mail deste usuário." }, { status: 400 });
  }

  const attachments = await listUserAttachmentFiles(id);
  const deleted = await prisma.user.deleteMany({ where: { id, email: user.email } });
  if (!deleted.count) {
    return NextResponse.json({ error: "O cadastro mudou. Atualize a lista e tente novamente." }, { status: 409 });
  }
  await deleteVaccinationFiles(attachments);

  await recordAdminAction({
    adminEmail: admin.email,
    action: "user_deleted",
    targetType: "user",
    targetId: id,
    summary: `Excluiu permanentemente a conta ${user.email}.`,
  });
  return NextResponse.json({ ok: true });
}
