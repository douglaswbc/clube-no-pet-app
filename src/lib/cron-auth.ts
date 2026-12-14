import type { NextRequest } from "next/server";
import { secretsMatch } from "@/lib/admin-auth";

/**
 * Autenticação dos endpoints de cron. O segredo vai em `Authorization: Bearer`
 * ou no cabeçalho `x-cron-secret`; nunca na URL. A comparação é timing-safe.
 */
export function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ") && secretsMatch(authHeader.slice("Bearer ".length), secret)) {
    return true;
  }

  const headerSecret = request.headers.get("x-cron-secret");
  return Boolean(headerSecret) && secretsMatch(headerSecret!, secret);
}
