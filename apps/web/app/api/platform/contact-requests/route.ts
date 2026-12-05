import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isPlatformAdmin } from "../../../_lib/org-context";
import {
  getSupabaseServiceRoleClient,
  serviceRoleConfigError,
} from "../../../_lib/supabase-server";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "read", "replied", "spam", "archived"]).optional(),
  notes: z.string().max(4000).optional(),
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
  return { service } as const;
}

export async function GET(request: NextRequest) {
  const auth = await requirePlatform();
  if ("error" in auth) return auth.error;

  const status = request.nextUrl.searchParams.get("status");
  let query = auth.service
    .from("contact_requests")
    .select(
      "id, created_at, status, full_name, email, company, phone, team_size, plan_interest, message, source, notified_at, notes, honeypot_hit",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const newCount = (data || []).filter((r) => r.status === "new" && !r.honeypot_hit).length;
  return NextResponse.json({ requests: data ?? [], newCount });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatform();
  if ("error" in auth) return auth.error;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.status) patch.status = parsed.data.status;
  if (typeof parsed.data.notes === "string") patch.notes = parsed.data.notes;

  const { data, error } = await auth.service
    .from("contact_requests")
    .update(patch)
    .eq("id", parsed.data.id)
    .select(
      "id, created_at, status, full_name, email, company, phone, team_size, plan_interest, message, source, notified_at, notes",
    )
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ request: data });
}
