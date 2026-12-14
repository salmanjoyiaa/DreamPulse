import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@dreampulse/db";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./public-env";

export type PublicSettings = { contact_email?: string; sales_note?: string };

/** Settings a super admin publishes for the marketing site (anonymous read, no cookies). */
export async function publicSettings(): Promise<PublicSettings> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return {};
  try {
    const sb = createClient<Database, "dreampulse">(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: "dreampulse" }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data } = await sb.rpc("public_settings");
    return (data ?? {}) as PublicSettings;
  } catch {
    return {};
  }
}
