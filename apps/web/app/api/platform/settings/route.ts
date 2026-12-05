import { NextResponse } from "next/server";
import { z } from "zod";
import { isPlatformAdmin } from "../../../_lib/org-context";
import {
  getSupabaseServiceRoleClient,
  serviceRoleConfigError,
} from "../../../_lib/supabase-server";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";

const patchSchema = z.object({
  contactNotifyEmail: z.string().trim().email().or(z.literal("")),
});

async function requirePlatform() {
  const route = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!route || !service) {
    return { error: NextResponse.json(serviceRoleConfigError(), { status: 503 }) } as const;
  }
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user || !(await isPlatformAdmin(route, user.id))) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) } as const;
  }
  return { route, service, user } as const;
}

export async function GET() {
  const auth = await requirePlatform();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("platform_settings")
    .select("key, value, updated_at")
    .eq("key", "contact_notify_email")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const value = (data?.value ?? {}) as { email?: string };
  return NextResponse.json({
    contactNotifyEmail: typeof value.email === "string" ? value.email : "",
    updatedAt: data?.updated_at ?? null,
    hasResend: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
    fallbackNotifyTo: process.env.CONTACT_NOTIFY_TO || "",
  });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatform();
  if ("error" in auth) return auth.error;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const { error } = await auth.service.from("platform_settings").upsert({
    key: "contact_notify_email",
    value: { email: parsed.data.contactNotifyEmail },
    updated_at: new Date().toISOString(),
    updated_by: auth.user.id,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, contactNotifyEmail: parsed.data.contactNotifyEmail });
}
