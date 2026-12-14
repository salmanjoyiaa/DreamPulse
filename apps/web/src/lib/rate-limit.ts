import "server-only";
import { adminClient } from "./supabase/admin";
import { ActionError } from "@dreampulse/db";

/** Fixed-window limiter backed by Postgres. Fails open if the database is unreachable. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<void> {
  const { data, error } = await adminClient().rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) {
    console.warn("[rate-limit] unavailable", error.message);
    return;
  }
  const r = data as { allowed: boolean; retry_after: number };
  if (!r.allowed) {
    const mins = Math.max(1, Math.ceil(r.retry_after / 60));
    throw new ActionError(`Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`, "rate_limited");
  }
}
