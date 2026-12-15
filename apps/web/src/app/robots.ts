import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/site-url";

const base = resolveSiteUrl(process.env);

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/me", "/platform", "/account", "/api", "/auth", "/no-access"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
