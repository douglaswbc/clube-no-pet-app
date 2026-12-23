import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { getIntegrationValues } from "@/lib/integration-credentials";
import { hasPaidSubscription } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { jwtSecret } from "@/lib/secrets";

export const accountEmailPurposes = ["activation", "recovery", "signup"] as const;
export type AccountEmailPurpose = (typeof accountEmailPurposes)[number];
type AccountVersion = { id: string; sessionVersion: number };

const minute = 60_000;
const hour = 60 * minute;
const lifetimes = { activation: 24 * hour, recovery: 15 * minute, signup: 30 * minute };
const maxAttempts = 5;
const messages = {
  activation: {
    subject: "Seu código de primeiro acesso ao Clube Nó Pet",
    instruction: "Abra o Clube Nó Pet, escolha Primeiro acesso e use o e-mail da compra.",
    validity: "24 horas",
  },
  recovery: {
    subject: "Seu código para redefinir a senha do Clube Nó Pet",
    instruction: "Volte à tela de recuperação de senha do Clube Nó Pet para preencher o código.",
    validity: "15 minutos",
  },
  signup: {
    subject: "Confirme seu e-mail no Clube Nó Pet",
    instruction: "Volte à tela de cadastro do Clube Nó Pet e informe o código para ativar sua conta gratuita.",
    validity: "30 minutos",
  },
};

function codeSecret() {
  return jwtSecret();
}

function digest(secret: string, parts: string[]) {
  return createHmac("sha256", secret).update(JSON.stringify(["clube-no-pet/email-code/v1", ...parts])).digest("hex");
}

function makeCode(secret: string, id: string, nonce: string) {
  return digest(secret, ["code", id, nonce]).slice(0, 8).toUpperCase();
}

export async function resendConfig() {
  const values = await getIntegrationValues(["resend.apiKey", "resend.fromEmail"]);
  const apiKey = values["resend.apiKey"]?.trim();
  const from = values["resend.fromEmail"]?.trim();
  const secret = codeSecret();
  return apiKey && from && secret ? { apiKey, from, secret } : null;
}

export async function deliverAccountCode(
  email: string,
  purpose: AccountEmailPurpose,
  source: "purchase" | "request"
): Promise<{ status: "sent" | "skipped" | "dev"; code?: string }> {
  const secret = codeSecret();
  const config = await resendConfig();
  if (!secret) return { status: "skipped" };
  if (!config && process.env.NODE_ENV === "production") return { status: "skipped" };

  const now = new Date();
  const id = digest(secret, ["recipient", purpose, email]);
  const account = await prisma.user.findUnique({
    where: { email },
    select: { id: true, sessionVersion: true, emailVerifiedAt: true },
  });

  if (purpose === "activation") {
    if (account || !(await hasPaidSubscription(email))) return { status: "skipped" };
  } else if (purpose === "signup") {
    if (!account || account.emailVerifiedAt) return { status: "skipped" };
  } else if (!account) {
    return { status: "skipped" };
  }

  const current = await prisma.accountEmailCode.findUnique({ where: { id } });
  const accountId = account?.id ?? null;
  const sessionVersion = account?.sessionVersion ?? null;
  const sameAccount = current?.accountId === accountId && current?.sessionVersion === sessionVersion;
  const awaitingDelivery = current && sameAccount && !current.sentAt && !current.consumedAt &&
    current.expiresAt > now && current.attempts < maxAttempts;

  if (source === "purchase" && current && !awaitingDelivery) return { status: "skipped" };
  if (source === "request" && current && now.getTime() - current.issuedAt.getTime() < minute) return { status: "skipped" };

  let code = current;
  if (!awaitingDelivery) {
    const windowStartedAt = current && now.getTime() - current.windowStartedAt.getTime() < hour
      ? current.windowStartedAt : now;
    const issuedInWindow = windowStartedAt === now ? 1 : (current?.issuedInWindow ?? 0) + 1;
    if (issuedInWindow > 5) return { status: "skipped" };

    const data = {
      nonce: randomUUID(), issuedAt: now, expiresAt: new Date(now.getTime() + lifetimes[purpose]),
      sentAt: null, consumedAt: null, attempts: 0, windowStartedAt, issuedInWindow, accountId, sessionVersion,
    };
    if (current) {
      const changed = await prisma.accountEmailCode.updateMany({
        where: { id, nonce: current.nonce },
        data,
      });
      if (!changed.count) return { status: "skipped" };
      code = { id, ...data };
    } else {
      try {
        code = await prisma.accountEmailCode.create({ data: { id, ...data } });
      } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
          return { status: "skipped" };
        }
        throw error;
      }
    }
  }
  if (!code) return { status: "skipped" };

  const deliveredCode = makeCode(secret, id, code.nonce);
  const { subject, instruction, validity } = messages[purpose];

  // Em desenvolvimento sem Resend configurado, o código é devolvido à rota
  // para permitir testar o fluxo localmente. Em produção ele nunca sai do servidor.
  if (!config) {
    await prisma.accountEmailCode.updateMany({ where: { id, nonce: code.nonce }, data: { sentAt: new Date() } });
    return { status: "dev", code: deliveredCode };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `clube-account/${code.nonce}`,
    },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject,
      text: `${instruction}\n\nSeu código é: ${deliveredCode}\n\nO código expira em ${validity} e só pode ser usado uma vez. Se você não reconhece este e-mail, pode ignorá-lo.`,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Falha no envio pelo Resend.");
  await prisma.accountEmailCode.updateMany({ where: { id, nonce: code.nonce }, data: { sentAt: new Date() } });
  return { status: "sent" };
}

export async function consumeAccountCode(
  tx: Prisma.TransactionClient,
  email: string,
  purpose: AccountEmailPurpose,
  attempt: string,
  account?: AccountVersion,
) {
  const secret = codeSecret();
  if (!secret) return false;
  const id = digest(secret, ["recipient", purpose, email]);
  const current = await tx.accountEmailCode.findUnique({ where: { id } });
  const now = new Date();
  if (!current || current.consumedAt || current.expiresAt <= now || current.attempts >= maxAttempts ||
      current.accountId !== (account?.id ?? null) || current.sessionVersion !== (account?.sessionVersion ?? null)) {
    return false;
  }

  const expected = Buffer.from(makeCode(secret, id, current.nonce), "ascii");
  const received = Buffer.from(attempt, "ascii");
  const valid = received.length === expected.length && timingSafeEqual(received, expected);
  const changed = await tx.accountEmailCode.updateMany({
    where: { id, nonce: current.nonce, expiresAt: { gt: now }, consumedAt: null, attempts: { lt: maxAttempts } },
    data: valid ? { consumedAt: now } : { attempts: { increment: 1 } },
  });
  return valid && changed.count === 1;
}
