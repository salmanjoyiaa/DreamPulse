import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { runHealth, runRetention, runRollup, runStaleDevices } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const JOBS = {
  retention: () => runRetention("cron"),
  rollup: () => runRollup(),
  // Health runs every 10 minutes and also checks for stale devices.
  health: async () => ({ ...(await runHealth()), ...(await runStaleDevices()) }),
} as const;

function authorized(req: NextRequest): boolean {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Vercel Cron calls these with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  if (!(job in JOBS)) return NextResponse.json({ error: "Unknown job" }, { status: 404 });
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const started = Date.now();
  try {
    const result = await JOBS[job as keyof typeof JOBS]();
    return NextResponse.json({ ok: true, job, ms: Date.now() - started, result });
  } catch (e) {
    console.error(`[cron:${job}]`, e);
    return NextResponse.json({ ok: false, job, error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
