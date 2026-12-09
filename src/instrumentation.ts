import type { Instrumentation } from "next";

/**
 * Registra erros de servidor em JSON no stdout (capturado pelo systemd/journald)
 * e, se ERROR_WEBHOOK_URL estiver configurado, encaminha para um serviço de
 * observabilidade. Nenhum cabeçalho da requisição é enviado, para não vazar
 * cookies ou tokens.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const message = error instanceof Error ? error.message : String(error);
  const digest = typeof error === "object" && error !== null && "digest" in error
    ? String((error as { digest?: unknown }).digest)
    : undefined;

  const payload = {
    level: "error",
    service: "clube-no-pet",
    message,
    digest,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    at: new Date().toISOString(),
  };

  console.error(JSON.stringify(payload));

  const webhook = process.env.ERROR_WEBHOOK_URL?.trim();
  if (!webhook) return;
  try {
    const url = new URL(webhook);
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // O relatório é complementar: nunca deve derrubar a resposta ao usuário.
  }
};
