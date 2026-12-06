import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { managerScopedMembershipIds } from "../../../_lib/manager-scope";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  let membershipIds: string[] | null = null;
  if (auth.role === "manager") {
    membershipIds = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
  }

  let query = auth.service
    .from("devices")
    .select(
      `
      id, membership_id, device_alias, ownership, os_name, os_version, app_version,
      approved, last_seen_at, created_at,
      organization_memberships ( profiles ( full_name, email ) )
    `,
    )
    .eq("organization_id", auth.organizationId)
    .order("last_seen_at", { ascending: false })
    .limit(200);
  if (membershipIds) query = query.in("membership_id", membershipIds);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = Date.now();
  const items = (data || []).map((row: any) => {
    const mem = Array.isArray(row.organization_memberships)
      ? row.organization_memberships[0]
      : row.organization_memberships;
    const profile = Array.isArray(mem?.profiles) ? mem?.profiles[0] : mem?.profiles;
    const last = row.last_seen_at ? new Date(row.last_seen_at).getTime() : 0;
    const ageMin = last ? (now - last) / 60000 : 9999;
    let status = "not_started";
    if (!row.approved) status = "enrolling";
    else if (ageMin <= 2) status = "healthy";
    else if (ageMin <= 30) status = "stale";
    else status = "stale";
    return {
      id: row.id,
      membershipId: row.membership_id,
      memberName: profile?.full_name || profile?.email || "Unknown",
      deviceAlias: row.device_alias,
      osName: row.os_name,
      osVersion: row.os_version,
      appVersion: row.app_version,
      approved: row.approved,
      lastSeenAt: row.last_seen_at,
      status,
    };
  });

  return NextResponse.json({
    items,
    summary: {
      enrolled: items.length,
      stale: items.filter((i) => i.status === "stale").length,
      awaiting: items.filter((i) => !i.approved).length,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    approved?: boolean;
  };
  if (!body.id || typeof body.approved !== "boolean") {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const { error } = await auth.service
    .from("devices")
    .update({ approved: body.approved })
    .eq("id", body.id)
    .eq("organization_id", auth.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
