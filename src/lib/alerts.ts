import { resendConfig } from "@/lib/account-email-code";
import { getLegalSettings } from "@/lib/legal";

/**
 * Envia um aviso operacional para a equipe. Falhas de e-mail nunca derrubam a
 * operação principal: o erro fica apenas no log do servidor.
 */
export async function sendAdminAlert(subject: string, text: string, to?: string) {
  let recipient = to?.trim() || process.env.ALERT_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim();
  if (!recipient) {
    const settings = await getLegalSettings();
    recipient = settings.alertEmail.trim();
  }
  if (!recipient) {
    console.warn(`Aviso não enviado (ALERT_EMAIL ausente): ${subject}`);
    return false;
  }

  let config: Awaited<ReturnType<typeof resendConfig>>;
  try {
    config = await resendConfig();
  } catch (error) {
    console.error("Configuração de e-mail inválida para o aviso.", error);
    return false;
  }
  if (!config) {
    console.warn(`Aviso não enviado (Resend não configurado): ${subject}`);
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [recipient],
        subject,
        text,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`Falha ao enviar aviso operacional (${response.status}).`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Falha ao enviar aviso operacional.", error);
    return false;
  }
}
