import { createClient } from "@supabase/supabase-js";
import type { Database, DreamPulseClient } from "@dreampulse/db";
import type { ServerEnv } from "@dreampulse/config/env";

/** Service-role client for scripts. Never ship this key to a browser. */
export function serviceClient(env: ServerEnv): DreamPulseClient {
  return createClient<Database, "dreampulse">(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    db: { schema: "dreampulse" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function inChunks<T>(items: T[], size: number, fn: (chunk: T[], index: number) => Promise<void>): Promise<void> {
  for (let i = 0; i < items.length; i += size) await fn(items.slice(i, i + size), i / size);
}

/** Runs async tasks with bounded concurrency, preserving result order. */
export async function pool<T, R>(items: T[], concurrency: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!, i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

export function must<R extends { data: unknown; error: { message: string } | null }>(result: R, what: string): NonNullable<R["data"]> {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data as NonNullable<R["data"]>;
}
