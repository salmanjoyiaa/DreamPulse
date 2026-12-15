import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { loggedFetch } from "./logged-fetch";
import type { Database, DreamPulseClient } from "@dreampulse/db";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../public-env";

/** Per-request client acting as the signed-in user. RLS applies. */
export async function createClient(): Promise<DreamPulseClient> {
  const store = await cookies();
  return createServerClient<Database, "dreampulse">(SUPABASE_URL, SUPABASE_ANON_KEY, {
    db: { schema: "dreampulse" },
    global: { fetch: loggedFetch },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
