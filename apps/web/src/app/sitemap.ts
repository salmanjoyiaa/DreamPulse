import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/site-url";
import { POSTS } from "@/lib/blog";

const base = resolveSiteUrl(process.env);

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/pricing", "/security", "/what-we-collect", "/demo", "/blog", "/legal/privacy", "/legal/terms"];
  return [
    ...pages.map((p) => ({ url: `${base}${p}`, changeFrequency: "monthly" as const, priority: p === "" ? 1 : 0.7 })),
    ...POSTS.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.date, changeFrequency: "yearly" as const, priority: 0.5 })),
  ];
}
