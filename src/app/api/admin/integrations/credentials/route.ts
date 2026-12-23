import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getIntegrationCredentialStatuses,
  IntegrationCredentialError,
  integrationCredentialKeys,
  isIntegrationCredentialKey,
  saveIntegrationCredentials,
} from "@/lib/integration-credentials";

const keySchema = z.enum(integrationCredentialKeys as [string, ...string[]]);
const bodySchema = z.object({
  values: z.record(z.string().max(4096, "Use até 4096 caracteres por credencial."), z.string().max(4096)),
});

export async function GET() {
  if (!(await getAdminSession("integrations.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  return NextResponse.json(
    { credentials: await getIntegrationCredentialStatuses() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PUT(request: NextRequest) {
  const admin = await getAdminSession("integrations.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador com permissão de escrita." }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed.data.values)) {
    if (!keySchema.safeParse(key).success || !isIntegrationCredentialKey(key)) {
      return NextResponse.json({ error: "Credencial desconhecida." }, { status: 400 });
    }
    updates[key] = value;
  }

  try {
    const changed = await saveIntegrationCredentials(updates, admin.email);
    await recordAdminAction({
      adminEmail: admin.email,
      action: "integration_credentials_updated",
      targetType: "system",
      summary: changed.length
        ? `Atualizou credenciais de integração: ${changed.join(", ")}.`
        : "Nenhuma credencial alterada.",
    });
    return NextResponse.json({ credentials: await getIntegrationCredentialStatuses() });
  } catch (error) {
    if (error instanceof IntegrationCredentialError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Falha ao gravar credenciais de integração.", error);
    return NextResponse.json({ error: "Não foi possível gravar as credenciais." }, { status: 500 });
  }
}
