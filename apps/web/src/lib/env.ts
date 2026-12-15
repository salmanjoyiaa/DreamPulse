import "server-only";
import { parseServerEnv, type ServerEnv } from "@dreampulse/config/env";
import { resolveSiteUrl } from "./site-url";

let cached: ServerEnv | null = null;

/** Validated server environment. Accepts the older variable names used by the first deployment. */
export function env(): ServerEnv {
  if (cached) return cached;
  const e = process.env;
  cached = parseServerEnv({
    ...e,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: e.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: resolveSiteUrl(e),
    APP_ENV: e.APP_ENV ?? (e.VERCEL_ENV === "production" ? "production" : e.VERCEL_ENV === "preview" ? "staging" : undefined),
  });
  return cached;
}
