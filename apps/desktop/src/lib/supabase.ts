import { createClient } from "@supabase/supabase-js";
import type { Database } from "@dreampulse/db";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

export const supabase = createClient<Database, "dreampulse">(SUPABASE_URL || "http://localhost", SUPABASE_ANON_KEY || "missing", {
  db: { schema: "dreampulse" },
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "dreampulse.desktop.auth" },
});

/** Machine code from a P0001 raised by an RPC (in `hint`), or null for network-type failures. */
export function errorCode(e: { code?: string; hint?: string | null; message?: string } | null): string | null {
  if (!e) return null;
  if (e.code === "P0001") return e.hint || "rejected";
  if (e.code && /^(22|23|42)/.test(e.code)) return "invalid";
  if (e.code === "PGRST301" || /JWT/i.test(e.message ?? "")) return "auth";
  return null;
}
