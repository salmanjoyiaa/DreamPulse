import { NextResponse } from "next/server";
import { resolveMembership, ADMIN_ROLES } from "../../../_lib/org-context";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";
import { getSupabaseServiceRoleClient } from "../../../_lib/supabase-server";

export async function GET() {
  const route = await createSupabaseRouteClient();
  if (!route) return NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 });
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const membership = await resolveMembership(route, user.id);
  if (!membership || !ADMIN_ROLES.has(String(membership.role))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const admin = getSupabaseServiceRoleClient() ?? route;
  const { data, error } = await admin
    .from("daily_employee_summaries")
    .select("*")
    .eq("organization_id", membership.organization_id)
    .order("work_date", { ascending: false })
    .limit(200);

  if (error) {
    // Fallback: attendance sessions if summaries empty/missing
    const sessions = await admin
      .from("attendance_sessions")
      .select("id, user_id, started_at, ended_at, status")
      .eq("organization_id", membership.organization_id)
      .order("started_at", { ascending: false })
      .limit(200);
    if (sessions.error) {
      return NextResponse.json({ error: sessions.error.message }, { status: 500 });
    }
    return NextResponse.json({ rows: sessions.data ?? [], source: "attendance_sessions" });
  }

  return NextResponse.json({ rows: data ?? [], source: "daily_employee_summaries" });
}
