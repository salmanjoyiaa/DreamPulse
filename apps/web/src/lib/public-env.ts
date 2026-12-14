/** Public values inlined at build time. Kept tiny so client bundles do not pull zod. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const DESKTOP_RELEASES_URL =
  process.env.NEXT_PUBLIC_DESKTOP_RELEASES_URL ?? "https://github.com/salmanjoyiaa/DreamPulse/releases/latest";
