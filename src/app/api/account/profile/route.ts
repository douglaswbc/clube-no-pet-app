import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const profileSchema = z.object({
  nome: z.string("Informe seu nome.").trim().min(1, "Informe seu nome.").max(120, "Use no máximo 120 caracteres."),
});

/**
 * Atualização dos dados básicos do titular. O e-mail é a identidade de login e
 * por isso não muda por aqui: a troca exige verificação do endereço novo e está
 * documentada como pendência da Fase 8.
 */
export async function PATCH(request: NextRequest) {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para atualizar seus dados." }, { status: 401 });

  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updated = await prisma.user.updateMany({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    data: { nome: parsed.data.nome },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Entre novamente para atualizar seus dados." }, { status: 401 });
  }

  return NextResponse.json(
    { ok: true, nome: parsed.data.nome },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
