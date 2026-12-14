"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database, DreamPulseClient } from "@dreampulse/db";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../public-env";

let client: DreamPulseClient | null = null;

export function browserClient(): DreamPulseClient {
  if (!client) client = createBrowserClient<Database, "dreampulse">(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: "dreampulse" } });
  return client;
}
