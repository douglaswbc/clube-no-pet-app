/**
 * Envio de e-mail transacional pelo Resend.
 *
 * O remetente e a chave ficam apenas no ambiente do servidor. Mensagens são
 * enviadas em texto simples; modelos editáveis não aceitam HTML nem scripts.
 */
export interface EmailProviderConfig {
  apiKey: string;
  from: string;
}

export function emailProviderConfig(): EmailProviderConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export function emailConfigured() {
  return emailProviderConfig() !== null;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: "not_configured";
  status?: number;
  providerMessageId?: string;
  error?: string;
}

export async function sendTransactionalEmail({
  to,
  subject,
  text,
  idempotencyKey,
}: {
  to: string;
  subject: string;
  text: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  const config = emailProviderConfig();
  if (!config) return { sent: false, skipped: "not_configured" };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from: config.from,
        to: [to],
        subject: subject.slice(0, 200),
        text: text.slice(0, 20_000),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      // Não registrar o corpo da resposta: ele pode conter dados do destinatário.
      console.error(`Falha no envio de e-mail (${response.status}).`);
      return { sent: false, status: response.status, error: "O provedor de e-mail recusou o envio." };
    }

    const data = (await response.json().catch(() => null)) as { id?: string } | null;
    return { sent: true, status: response.status, providerMessageId: data?.id || "" };
  } catch (error) {
    console.error("Falha de conexão com o provedor de e-mail.", error);
    return { sent: false, error: "Falha de conexão com o provedor de e-mail." };
  }
}
