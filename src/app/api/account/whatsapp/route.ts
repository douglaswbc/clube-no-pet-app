import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { maskPhone, normalizeWhatsAppPhone } from "@/lib/email-templates";

export const dynamic = "force-dynamic";

const optInSchema = z.object({
  phone: z.string().trim().min(10, "Informe o telefone com DDD.").max(24),
  consent: z.literal(true, { error: "Confirme o consentimento para receber mensagens." }),
});

/**
 * Opt-in de WhatsApp do tutor.
 *
 * O telefone só é armazenado com consentimento explícito. O envio real continua
 * condicionado ao provedor oficial configurado no servidor. A qualquer momento o
 * tutor pode remover o consentimento e o telefone pela mesma rota (DELETE).
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { whatsappPhone: true, whatsappOptInAt: true, whatsappOptOutAt: true },
  });
  return NextResponse.json(
    {
      phone: row?.whatsappPhone ? maskPhone(row.whatsappPhone) : "",
      optedIn: Boolean(row?.whatsappOptInAt),
      optedInAt: row?.whatsappOptInAt ?? null,
      optedOutAt: row?.whatsappOptOutAt ?? null,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsed = optInSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  const normalized = normalizeWhatsAppPhone(parsed.data.phone);
  if (!normalized.valid) {
    return NextResponse.json({ error: "Telefone inválido. Use DDD e número." }, { status: 400 });
  }

  const now = new Date();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      whatsappPhone: normalized.phone,
      whatsappOptInAt: now,
      whatsappOptOutAt: null,
    },
  });

  return NextResponse.json(
    { phone: maskPhone(normalized.phone), optedIn: true, optedInAt: now },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  // Remove o telefone e registra a data do opt-out. Preferências de categoria
  // não são reescritas: o opt-out global de WhatsApp prevalece sobre elas.
  await prisma.user.update({
    where: { id: user.id },
    data: {
      whatsappPhone: "",
      whatsappOptInAt: null,
      whatsappOptOutAt: new Date(),
    },
  });

  return NextResponse.json(
    { phone: "", optedIn: false },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
