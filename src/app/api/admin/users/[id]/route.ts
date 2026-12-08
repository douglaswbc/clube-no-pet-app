import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { accessOverrides } from "@/lib/membership";
import { issuePasswordSetupCode } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const settings = z.object({ accessOverride: z.enum(accessOverrides) });
const deletion = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const { id } = await context.params;
  const { setupCode, data } = issuePasswordSetupCode();
  try {
    const user = await prisma.user.update({
      where: { id, accessOverride: "allowed", passwordHash: null },
      data,
      select: { id: true, nome: true, email: true },
    });
    return NextResponse.json({ ...user, setupCode, expiresAt: data.passwordSetupExpiresAt }, {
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
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const parsed = settings.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Selecione uma opção de acesso válida." }, { status: 400 });
  }
  const { id } = await context.params;
  const updated = await prisma.user.updateMany({ where: { id }, data: parsed.data });
  return updated.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) {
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

  const deleted = await prisma.user.deleteMany({ where: { id, email: user.email } });
  return deleted.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "O cadastro mudou. Atualize a lista e tente novamente." }, { status: 409 });
}
