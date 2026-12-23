/**
 * Integração com a WhatsApp Business Platform (API oficial da Meta).
 *
 * Regras de segurança e conformidade:
 * - Nenhuma automação não oficial (sessões pessoais, QR Code de WhatsApp Web).
 * - O envio real só acontece quando as credenciais oficiais estão
 *   configuradas E `WHATSAPP_ENABLED=true`. Sem isso, a função apenas informa
 *   que o canal não está configurado.
 * - As credenciais vêm do painel administrativo (cifradas no banco) ou, como
 *   fallback, do ambiente. Tokens nunca são registrados em log nem devolvidos
 *   por API.
 * - Mensagens promocionais exigem consentimento registrado nas preferências
 *   de notificação do tutor.
 */

import { getIntegrationValues } from "@/lib/integration-credentials";

export interface WhatsAppConfig {
  apiUrl: string;
  accessToken: string;
  phoneNumberId: string;
}

export async function whatsappConfig(): Promise<WhatsAppConfig | null> {
  const values = await getIntegrationValues([
    "whatsapp.enabled",
    "whatsapp.accessToken",
    "whatsapp.phoneNumberId",
    "whatsapp.apiVersion",
  ]);
  if (values["whatsapp.enabled"] !== "true") return null;
  const accessToken = values["whatsapp.accessToken"]?.trim();
  const phoneNumberId = values["whatsapp.phoneNumberId"]?.trim();
  if (!accessToken || !phoneNumberId) return null;
  const version = values["whatsapp.apiVersion"]?.trim() || "v21.0";
  const apiUrl =
    process.env.WHATSAPP_API_URL?.trim() ||
    `https://graph.facebook.com/${version}`;
  return { apiUrl: apiUrl.replace(/\/$/, ""), accessToken, phoneNumberId };
}

export async function whatsappConfigured() {
  return (await whatsappConfig()) !== null;
}

export interface WhatsAppTemplateMessage {
  to: string;
  template: string;
  language?: string;
  /** Parâmetros do corpo do template, na ordem definida na Meta. */
  bodyParameters?: string[];
}

export interface WhatsAppSendResult {
  sent: boolean;
  skipped?: "not_configured" | "invalid_recipient";
  status?: number;
  error?: string;
}

/**
 * Envia um template aprovado. Templates são obrigatórios fora da janela de
 * 24h e precisam ser aprovados no gerenciador da Meta.
 */
export async function sendWhatsAppTemplate({
  to,
  template,
  language = "pt_BR",
  bodyParameters = [],
}: WhatsAppTemplateMessage): Promise<WhatsAppSendResult> {
  const config = await whatsappConfig();
  if (!config) return { sent: false, skipped: "not_configured" };

  const recipient = to.replace(/\D/g, "");
  if (recipient.length < 10 || recipient.length > 15) {
    return { sent: false, skipped: "invalid_recipient" };
  }

  const components = bodyParameters.length
    ? [{ type: "body", parameters: bodyParameters.map((text) => ({ type: "text", text })) }]
    : undefined;

  try {
    const response = await fetch(`${config.apiUrl}/${config.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: { name: template, language: { code: language }, components },
      }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      // Não expor o corpo completo: pode conter dados do destinatário.
      console.error(`Falha ao enviar WhatsApp (${response.status}).`);
      return { sent: false, status: response.status, error: "Falha no provedor de WhatsApp." };
    }
    return { sent: true, status: response.status };
  } catch (error) {
    console.error("Falha ao enviar WhatsApp.", error);
    return { sent: false, error: "Falha de conexão com o provedor de WhatsApp." };
  }
}
