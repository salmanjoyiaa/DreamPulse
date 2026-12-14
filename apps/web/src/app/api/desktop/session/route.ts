import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ActionError } from "@dreampulse/db";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/public-env";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Desktop sign-in. Same rules as the web login (email or "company / username", rate limits,
 * one generic error), but returns tokens for the desktop app instead of setting cookies.
 * Only the Tauri app origins may call it from a browser context.
 */
const ALLOWED_ORIGINS = new Set(["tauri://localhost", "http://tauri.localhost", "https://tauri.localhost", "http://localhost:1420"]);
const BAD = "That email, username or password is not right.";

function cors(req: NextRequest, res: NextResponse) {
  const o = req.headers.get("origin");
  if (o && ALLOWED_ORIGINS.has(o)) {
    res.headers.set("Access-Control-Allow-Origin", o);
    res.headers.set("Vary", "Origin");
    res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "content-type");
    res.headers.set("Access-Control-Max-Age", "600");
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function OPTIONS(req: NextRequest) {
  return cors(req, new NextResponse(null, { status: 204 }));
}

const schema = z.object({ identifier: z.string().trim().min(3).max(200), password: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  const fail = (error: string, status: number) => cors(req, NextResponse.json({ error }, { status }));
  const o = req.headers.get("origin");
  if (o && !ALLOWED_ORIGINS.has(o)) return fail("Origin not allowed.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Enter your email or company / username and your password.", 400);
  const { identifier, password } = parsed.data;

  try {
    const ip = await clientIp();
    await rateLimit(`login:ip:${ip}`, 20, 600);
    await rateLimit(`login:id:${identifier.toLowerCase()}`, 8, 600);
  } catch (e) {
    return fail(e instanceof ActionError ? e.message : "Too many attempts.", 429);
  }

  let email: string | null = null;
  if (identifier.includes("@")) email = identifier.toLowerCase();
  else {
    const m = identifier.match(/^\s*([a-z0-9-]+)\s*\/\s*([a-z0-9._-]+)\s*$/i);
    if (m) email = ((await adminClient().rpc("resolve_login", { p_company_slug: m[1]!, p_username: m[2]! })).data as string | null) ?? null;
  }
  if (!email) return fail(BAD, 401);

  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.session) return fail(BAD, 401);
  const s = data.session;
  return cors(req, NextResponse.json({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at }));
}
