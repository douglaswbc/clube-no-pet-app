import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { deleteAccountSchema } from "@/lib/account-form";
import { getLegalSettings } from "@/lib/legal";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { deleteVaccinationFiles, listUserAttachmentFiles } from "@/lib/vaccination-storage";

function safeHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para acessar sua conta." }, { status: 401 });
  const account = await prisma.user.findUnique({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    select: { passwordHash: true },
  });
  if (!account) return NextResponse.json({ error: "Entre novamente para acessar sua conta." }, { status: 401 });

  const settings = await getLegalSettings();
  const renewalUrl = safeHttpsUrl(
    settings.checkoutMonthlyUrl ||
      process.env.SUBSCRIPTION_RENEWAL_URL ||
      process.env.NEXT_PUBLIC_CHECKOUT_URL ||
      ""
  );

  return NextResponse.json({
    hasPassword: Boolean(account.passwordHash),
    renewalUrl,
    membership: user.membership,
    termsAcceptedAt: user.termsAcceptedAt,
    termsVersion: user.termsVersion,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para acessar sua conta." }, { status: 401 });

  const parsed = deleteAccountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const account = await prisma.user.findUnique({
      where: { id: user.id, sessionVersion: user.sessionVersion },
      select: { passwordHash: true },
    });
    if (!account?.passwordHash) {
      return NextResponse.json({ error: "Defina uma senha pessoal para confirmar a exclusão." }, { status: 409 });
    }
    if (!(await verifyPassword(parsed.data.currentPassword, account.passwordHash))) {
      return NextResponse.json({ error: "A senha atual está incorreta." }, { status: 401 });
    }

    const attachments = await listUserAttachmentFiles(user.id);
    const deleted = await prisma.user.deleteMany({
      where: { id: user.id, sessionVersion: user.sessionVersion },
    });
    if (!deleted.count) {
      return NextResponse.json({ error: "Sua sessão mudou. Entre novamente para continuar." }, { status: 409 });
    }
    await deleteVaccinationFiles(attachments);
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch {
    console.error("Falha inesperada ao excluir uma conta.");
    return NextResponse.json({ error: "Não foi possível excluir a conta. Tente novamente." }, { status: 500 });
  }
}
