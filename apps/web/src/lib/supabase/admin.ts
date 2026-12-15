import "server-only";
import { createClient } from "@supabase/supabase-js";
import { loggedFetch } from "./logged-fetch";
import type { Database, DreamPulseClient } from "@dreampulse/db";
import { env } from "../env";

let client: DreamPulseClient | null = null;

/**
 * Service-role client. Bypasses RLS: only use after the caller's authority has been checked
 * with the user client, and never pass its results to a client without filtering.
 */
export function adminClient(): DreamPulseClient {
  if (client) return client;
  const e = env();
  client = createClient<Database, "dreampulse">(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
    db: { schema: "dreampulse" },
    global: { fetch: loggedFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
