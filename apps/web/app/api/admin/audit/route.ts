import { NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("audit_events")
    .select("id, action, actor_user_id, target_type, metadata, meta, created_at")
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const items = (data || []).map((row: any) => ({
    id: row.id,
    action: row.action,
    actor: row.actor_user_id || "system",
    created_at: row.created_at,
    detail: JSON.stringify(row.metadata || row.meta || {}),
  }));

  return NextResponse.json({ items });
}
