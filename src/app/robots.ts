import type { MetadataRoute } from "next";
import { getLegalSettings } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = resolveSiteUrl(await getLegalSettings());
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/app", "/login", "/cadastro", "/encontrado", "/tag", "/parceiro"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
