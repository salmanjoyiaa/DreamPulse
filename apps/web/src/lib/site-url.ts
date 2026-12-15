type Env = Record<string, string | undefined>;

/**
 * The address people use to reach this deployment: links in emails, the sitemap and share previews.
 * An explicit NEXT_PUBLIC_SITE_URL wins, except a localhost value left in a Vercel project. Otherwise
 * Vercel's own production domain is used, which follows a renamed project or a new custom domain.
 */
export function resolveSiteUrl(e: Env): string {
  const onVercel = !!e.VERCEL_ENV;
  const usable = (v?: string) => (v && !(onVercel && /\/\/(localhost|127\.)/.test(v)) ? v.replace(/\/+$/, "") : undefined);
  const host = e.VERCEL_ENV === "production" ? (e.VERCEL_PROJECT_PRODUCTION_URL ?? e.VERCEL_URL) : e.VERCEL_URL;
  return usable(e.NEXT_PUBLIC_SITE_URL) ?? (host ? `https://${host}` : undefined) ?? usable(e.NEXT_PUBLIC_APP_URL) ?? "http://localhost:3000";
}
