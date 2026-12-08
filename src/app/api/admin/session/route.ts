import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { closeAdminSession, isAdminConfigured, openAdminSession } from "@/lib/admin-auth";

const login = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(160),
});

export async function POST(request: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "Configure as credenciais administrativas no servidor." }, { status: 503 });
  }
  const credentials = login.safeParse(await request.json().catch(() => null));
  if (!credentials.success || !(await openAdminSession(credentials.data.email, credentials.data.password))) {
    return NextResponse.json({ error: "Credenciais administrativas inválidas." }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await closeAdminSession();
  return NextResponse.json({ ok: true });
}
