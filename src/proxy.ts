import { NextResponse, type NextRequest } from "next/server";
import { isAllowedRequestOrigin } from "@/lib/request-origin";

/**
 * Proteção central contra requisições indevidas (CSRF) nas APIs.
 *
 * Requisições que alteram dados precisam vir da própria origem. Webhooks e
 * cron continuam funcionando porque não enviam `Origin` e são autenticados por
 * segredo próprio em cada rota. A autorização por sessão continua sendo feita
 * dentro de cada rota — o proxy é apenas uma barreira adicional.
 */
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function proxy(request: NextRequest) {
  if (safeMethods.has(request.method)) return NextResponse.next();

  const allowed = isAllowedRequestOrigin({
    origin: request.headers.get("origin"),
    host: request.headers.get("host"),
    forwardedHost: request.headers.get("x-forwarded-host"),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    secFetchSite: request.headers.get("sec-fetch-site"),
  });

  if (!allowed) {
    return NextResponse.json(
      { error: "Origem da requisição não permitida." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
