import * as webpush from "web-push";
import { getLegalSettings } from "@/lib/legal";

let configuredFor = "";

/**
 * A chave pública pode vir do painel administrativo (banco), sem novo build.
 * A variável NEXT_PUBLIC_VAPID_PUBLIC_KEY continua como fallback.
 */
export async function getPublicVapidKey(): Promise<string> {
  try {
    const settings = await getLegalSettings();
    return settings.vapidPublicKey.trim() || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  } catch {
    return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  }
}

export async function ensureVapidConfigured(): Promise<boolean> {
  const settings = await getLegalSettings();
  const publicKey = settings.vapidPublicKey.trim() || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    settings.vapidSubject.trim() ||
    process.env.VAPID_SUBJECT ||
    "mailto:contato@atelienopet.com.br";

  if (!publicKey || !privateKey) {
    return false;
  }

  const signature = `${publicKey}:${privateKey}:${subject}`;
  if (configuredFor === signature) return true;

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configuredFor = signature;
  return true;
}

export { webpush };
