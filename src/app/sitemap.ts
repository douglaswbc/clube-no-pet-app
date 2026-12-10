import type { MetadataRoute } from "next";
import { getLegalSettings } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";
import { legalPaths } from "@/lib/terms";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = resolveSiteUrl(await getLegalSettings());
  const lastModified = new Date();

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${siteUrl}/afiliados`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${siteUrl}${legalPaths.terms}`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}${legalPaths.privacy}`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}${legalPaths.refund}`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
