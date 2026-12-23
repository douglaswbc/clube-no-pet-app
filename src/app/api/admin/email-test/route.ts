import { NextResponse } from "next/server";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { resendConfig } from "@/lib/account-email-code";
import { sendAdminAlert } from "@/lib/alerts";

export async function POST() {
  const admin = await getAdminSession("communication.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  let configured = false;
  try {
    configured = Boolean(await resendConfig());
  } catch {
    configured = false;
  }
  if (!configured) {
    return NextResponse.json({ error: "Configure o Resend em Admin → Integrações e defina JWT_SECRET." }, { status: 503 });
  }

  const sent = await sendAdminAlert(
    "Teste de e-mail do Clube Nó Pet",
    [
      "Se você recebeu esta mensagem, o envio pelo Resend está funcionando.",
      "Confirme também se a mensagem chegou na caixa de entrada e não em spam.",
      `Horário do teste: ${new Date().toISOString()}`,
    ].join("\n"),
    admin.email
  );

  await recordAdminAction({
    adminEmail: admin.email,
    action: "email_tested",
    targetType: "system",
    summary: sent ? `Enviou e-mail de teste para ${admin.email}.` : "Tentou enviar e-mail de teste, mas o envio falhou.",
  });

  if (!sent) {
    return NextResponse.json({ error: "O Resend recusou o envio. Confira o domínio verificado e os logs." }, { status: 502 });
  }
  return NextResponse.json({ ok: true, to: admin.email });
}
