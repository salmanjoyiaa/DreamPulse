import type { MetadataRoute } from "next";

const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/me", "/platform", "/account", "/api", "/auth", "/no-access"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
