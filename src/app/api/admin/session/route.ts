import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { closeAdminSession, getAdminSession, isAdminConfigured, openAdminSession } from "@/lib/admin-auth";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";

const login = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(160),
});

function clientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "local";
}

export async function POST(request: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "Configure as credenciais administrativas no servidor." }, { status: 503 });
  }

  const credentials = login.safeParse(await request.json().catch(() => null));
  const ip = clientIp(request);
  const email = credentials.success ? credentials.data.email.toLowerCase() : "desconhecido";
  const ipLimit = rateLimit(`admin-login-ip:${ip}`, 20, 15 * 60_000);
  const key = `admin-login:${ip}:${email}`;
  const attemptLimit = rateLimit(key, 5, 15 * 60_000);

  if (!ipLimit.allowed || !attemptLimit.allowed) {
    const retryAfter = Math.max(ipLimit.retryAfter, attemptLimit.retryAfter);
    return NextResponse.json(
      { error: "Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  if (!credentials.success || !(await openAdminSession(credentials.data.email, credentials.data.password))) {
    return NextResponse.json({ error: "Credenciais administrativas inválidas." }, { status: 401 });
  }

  resetRateLimit(key);
  await recordAdminAction({
    adminEmail: credentials.data.email.toLowerCase(),
    action: "login",
    targetType: "admin",
    summary: "Entrou no painel administrativo.",
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const admin = await getAdminSession();
  await closeAdminSession();
  if (admin) {
    await recordAdminAction({
      adminEmail: admin.email,
      action: "logout",
      targetType: "admin",
      summary: "Saiu do painel administrativo.",
    });
  }
  return NextResponse.json({ ok: true });
}
