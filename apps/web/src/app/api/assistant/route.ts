import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ActionError } from "@dreampulse/db";
import { assistantContext } from "@/lib/assistant/context";
import { complete } from "@/lib/assistant/llm";
import { rateLimit } from "@/lib/rate-limit";
import { getSession, getSupabase, isOpen } from "@/lib/session";

export const dynamic = "force-dynamic";

const body = z.object({
  company: z.string().uuid(),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(20)
    .refine((m) => m[m.length - 1]!.role === "user", "The last message must be a question"),
});

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });

/** Answers one question about the signed-in person's own data. Same-origin, authenticated, rate limited. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return json({ error: "Forbidden" }, 403);
  const session = await getSession();
  if (!session) return json({ error: "Sign in again." }, 401);

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Ask a shorter question." }, 400);
  // The company must be one of the caller's own, open memberships; anything else is refused.
  const company = session.memberships.find((m) => m.company_id === parsed.data.company && isOpen(m));
  if (!company) return json({ error: "Forbidden" }, 403);

  try {
    await rateLimit(`assistant:${session.user_id}`, 30, 3600);
  } catch (e) {
    if (e instanceof ActionError) return json({ error: e.message }, 429);
    throw e;
  }

  try {
    const context = await assistantContext(await getSupabase(), company, session.user_id, session.full_name);
    const answer = await complete(context, parsed.data.messages.slice(-10));
    return json({ answer });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "not_configured") return json({ error: "The assistant is not set up on this server yet." }, 503);
    console.error("[assistant]", msg);
    return json({ error: "The assistant is unavailable right now. Try again in a minute." }, 502);
  }
}
