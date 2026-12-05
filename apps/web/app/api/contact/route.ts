import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import {
  getSupabaseServiceRoleClient,
  serviceRoleConfigError,
} from "../../_lib/supabase-server";

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  teamSize: z.string().trim().max(40).optional().or(z.literal("")),
  planInterest: z
    .enum(["basic", "pro", "enterprise", ""])
    .optional()
    .or(z.literal("")),
  message: z.string().trim().min(10).max(4000),
  source: z.string().trim().max(40).default("pricing"),
  pagePath: z.string().trim().max(200).optional(),
  website: z.string().max(0).optional().or(z.literal("")), // honeypot
});

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function rateLimited(key: string, limit = 5, windowMs = 60 * 60 * 1000) {
  const now = Date.now();
  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt < now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function hashIp(ip: string | null) {
  if (!ip) return null;
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

export async function POST(request: NextRequest) {
  const service = getSupabaseServiceRoleClient();
  if (!service) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }

  const parsed = contactSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const body = parsed.data;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null;
  const ipHash = hashIp(ip);
  const rateKey = `${ipHash || "unknown"}:${body.email.toLowerCase()}`;
  if (rateLimited(rateKey)) {
    return NextResponse.json({ ok: true });
  }

  const honeypotHit = Boolean(body.website && body.website.length > 0);
  const { data: inserted, error } = await service
    .from("contact_requests")
    .insert({
      full_name: body.fullName,
      email: body.email,
      company: body.company || null,
      phone: body.phone || null,
      team_size: body.teamSize || null,
      plan_interest: body.planInterest || null,
      message: body.message,
      source: body.source || "pricing",
      page_path: body.pagePath || null,
      user_agent: request.headers.get("user-agent")?.slice(0, 400) || null,
      ip_hash: ipHash,
      honeypot_hit: honeypotHit,
      status: honeypotHit ? "spam" : "new",
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message || "insert_failed" }, { status: 500 });
  }

  if (honeypotHit) {
    return NextResponse.json({ ok: true });
  }

  const { data: setting } = await service
    .from("platform_settings")
    .select("value")
    .eq("key", "contact_notify_email")
    .maybeSingle();

  const settingValue = (setting?.value ?? {}) as { email?: string };
  const notifyTo =
    (typeof settingValue.email === "string" && settingValue.email.trim()) ||
    process.env.CONTACT_NOTIFY_TO ||
    "";

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (notifyTo && apiKey && from) {
    try {
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: notifyTo,
        replyTo: body.email,
        subject: `DreamPulse pricing request · ${body.company || body.fullName}`,
        text: [
          `Name: ${body.fullName}`,
          `Email: ${body.email}`,
          `Company: ${body.company || "—"}`,
          `Team size: ${body.teamSize || "—"}`,
          `Plan interest: ${body.planInterest || "—"}`,
          `Source: ${body.source}`,
          "",
          body.message,
        ].join("\n"),
      });
      await service
        .from("contact_requests")
        .update({ notified_at: new Date().toISOString() })
        .eq("id", inserted.id);
    } catch {
      // Request is stored even if email fails.
    }
  }

  return NextResponse.json({ ok: true, id: inserted.id });
}
