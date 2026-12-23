import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";

/**
 * Credenciais das integrações externas editáveis em Admin → Integrações.
 *
 * O painel grava os valores cifrados em `IntegrationCredential`. O ambiente
 * continua aceito como fallback (instalações antigas e primeiro acesso), mas
 * nunca é sobrescrito pela aplicação. Segredos não são devolvidos pela API:
 * somente o estado (configurado/origem) e a data da última alteração.
 *
 * Chaves são estáveis e não devem ser renomeadas sem migração.
 */
const context = "clube-no-pet-integration-credentials-v1";

export const integrationCredentialCatalog = [
  {
    key: "mercadopago.enabled",
    group: "Mercado Pago",
    label: "Habilitar cobrança pelo Mercado Pago",
    env: "MERCADOPAGO_ENABLED",
    secret: false,
    boolean: true,
    help: "Use \"true\" para ativar. Sem isso, o checkout fica indisponível e nenhuma cobrança é criada.",
  },
  {
    key: "mercadopago.accessToken",
    group: "Mercado Pago",
    label: "Access Token",
    env: "MERCADOPAGO_ACCESS_TOKEN",
    secret: true,
    boolean: false,
    help: "Credencial de produção ou de teste da aplicação de Assinaturas.",
  },
  {
    key: "mercadopago.publicKey",
    group: "Mercado Pago",
    label: "Public Key",
    env: "MERCADOPAGO_PUBLIC_KEY",
    secret: false,
    boolean: false,
    help: "Chave pública usada no navegador para tokenizar o cartão.",
  },
  {
    key: "mercadopago.webhookSecret",
    group: "Mercado Pago",
    label: "Secret de Webhooks",
    env: "MERCADOPAGO_WEBHOOK_SECRET",
    secret: true,
    boolean: false,
    help: "Secret próprio de Webhooks (não é o Access Token nem o Client Secret). Valida a assinatura das notificações.",
  },
  {
    key: "whatsapp.enabled",
    group: "WhatsApp Business",
    label: "Habilitar envio pelo WhatsApp",
    env: "WHATSAPP_ENABLED",
    secret: false,
    boolean: true,
    help: "Use \"true\" para ativar. Sem isso, o canal fica apenas como preferência do tutor.",
  },
  {
    key: "whatsapp.accessToken",
    group: "WhatsApp Business",
    label: "Access Token da Meta",
    env: "WHATSAPP_ACCESS_TOKEN",
    secret: true,
    boolean: false,
    help: "Token permanente da WhatsApp Business Platform (API oficial da Meta).",
  },
  {
    key: "whatsapp.phoneNumberId",
    group: "WhatsApp Business",
    label: "Phone Number ID",
    env: "WHATSAPP_PHONE_NUMBER_ID",
    secret: false,
    boolean: false,
    help: "Identificador do número remetente no painel da Meta.",
  },
  {
    key: "whatsapp.apiVersion",
    group: "WhatsApp Business",
    label: "Versão da API",
    env: "WHATSAPP_API_VERSION",
    secret: false,
    boolean: false,
    help: "Opcional. Padrão: v21.0.",
  },
  {
    key: "resend.apiKey",
    group: "Resend",
    label: "API Key",
    env: "RESEND_API_KEY",
    secret: true,
    boolean: false,
    help: "Chave do servidor com permissão de envio no Resend.",
  },
  {
    key: "resend.fromEmail",
    group: "Resend",
    label: "Remetente",
    env: "RESEND_FROM_EMAIL",
    secret: false,
    boolean: false,
    help: "Use um endereço em domínio verificado, por exemplo Clube Nó Pet <acesso@seudominio.com.br>.",
  },
] as const;

export type IntegrationCredentialKey = (typeof integrationCredentialCatalog)[number]["key"];

export const integrationCredentialKeys = integrationCredentialCatalog.map((entry) => entry.key);

export function isIntegrationCredentialKey(value: string): value is IntegrationCredentialKey {
  return integrationCredentialCatalog.some((entry) => entry.key === value);
}

export class IntegrationCredentialError extends Error {}

/** Valor efetivo: banco (decifrado) primeiro, ambiente como fallback. */
export async function getIntegrationValue(key: IntegrationCredentialKey): Promise<string> {
  const definition = integrationCredentialCatalog.find((entry) => entry.key === key);
  try {
    const row = await prisma.integrationCredential.findUnique({ where: { key }, select: { value: true } });
    if (row?.value) return decryptSecret(row.value, context);
  } catch (error) {
    // Banco indisponível ou chave de criptografia diferente: segue para o ambiente.
    console.error(`Falha ao ler a credencial ${key} do painel.`, error instanceof Error ? error.message : undefined);
  }
  return (definition?.env ? process.env[definition.env] : "")?.trim() ?? "";
}

export async function getIntegrationValues(
  keys: readonly IntegrationCredentialKey[],
): Promise<Partial<Record<IntegrationCredentialKey, string>>> {
  const entries = await Promise.all(keys.map(async (key) => [key, await getIntegrationValue(key)] as const));
  return Object.fromEntries(entries) as Partial<Record<IntegrationCredentialKey, string>>;
}

export interface IntegrationCredentialStatus {
  key: IntegrationCredentialKey;
  group: string;
  label: string;
  secret: boolean;
  boolean: boolean;
  help: string;
  configured: boolean;
  /** Para chaves booleanas: valor efetivo. Nunca expõe segredos. */
  booleanValue: boolean | null;
  source: "panel" | "env" | "missing";
  updatedAt: string | null;
  updatedBy: string;
}

/** Estado das credenciais para o painel. Nunca inclui o valor. */
export async function getIntegrationCredentialStatuses(): Promise<IntegrationCredentialStatus[]> {
  let rows = new Map<string, { updatedAt: Date; updatedBy: string }>();
  try {
    const stored = await prisma.integrationCredential.findMany({
      select: { key: true, updatedAt: true, updatedBy: true },
    });
    rows = new Map(stored.map((row) => [row.key, { updatedAt: row.updatedAt, updatedBy: row.updatedBy }]));
  } catch (error) {
    console.error("Falha ao listar credenciais de integração.", error instanceof Error ? error.message : undefined);
  }

  return Promise.all(
    integrationCredentialCatalog.map(async (entry) => {
      const stored = rows.get(entry.key);
      const value = await getIntegrationValue(entry.key);
      const configured = Boolean(value);
      const isBoolean = "boolean" in entry && entry.boolean === true;
      return {
        key: entry.key,
        group: entry.group,
        label: entry.label,
        secret: entry.secret,
        boolean: isBoolean,
        help: entry.help,
        configured,
        booleanValue: isBoolean && configured ? value === "true" : null,
        source: stored ? ("panel" as const) : configured ? ("env" as const) : ("missing" as const),
        updatedAt: stored ? stored.updatedAt.toISOString() : null,
        updatedBy: stored?.updatedBy ?? "",
      };
    }),
  );
}

/**
 * Grava as credenciais informadas. Uma string vazia remove o valor do painel e
 * volta a usar o ambiente. Requer `ADMIN_SESSION_SECRET` válido para cifrar.
 */
export async function saveIntegrationCredentials(
  updates: Partial<Record<IntegrationCredentialKey, string>>,
  updatedBy: string,
): Promise<IntegrationCredentialKey[]> {
  const changed: IntegrationCredentialKey[] = [];
  const entries = Object.entries(updates).filter((entry): entry is [IntegrationCredentialKey, string] =>
    isIntegrationCredentialKey(entry[0]) && typeof entry[1] === "string",
  );
  if (entries.length === 0) return changed;

  await prisma.$transaction(async (tx) => {
    for (const [key, raw] of entries) {
      const value = raw.trim();
      if (!value) {
        await tx.integrationCredential.deleteMany({ where: { key } });
        changed.push(key);
        continue;
      }
      const definition = integrationCredentialCatalog.find((entry) => entry.key === key);
      if (definition?.boolean && value !== "true" && value !== "false") {
        throw new IntegrationCredentialError(`${definition.label}: use "true" ou "false".`);
      }
      const encrypted = encryptSecret(value, context);
      await tx.integrationCredential.upsert({
        where: { key },
        create: { key, value: encrypted, updatedBy },
        update: { value: encrypted, updatedBy },
      });
      changed.push(key);
    }
  });
  return changed;
}
