import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { managerScopedMembershipIds } from "../../../_lib/manager-scope";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  let query = auth.service
    .from("leave_requests")
    .select(
      `
      id, membership_id, leave_type_id, starts_on, ends_on, reason, status, created_at,
      leave_types ( name, paid ),
      organization_memberships ( profiles ( full_name ) )
    `,
    )
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (auth.role === "manager") {
    const ids = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
    query = query.in("membership_id", ids);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: types } = await auth.service
    .from("leave_types")
    .select("id, name, paid, is_active")
    .eq("organization_id", auth.organizationId)
    .eq("is_active", true);

  const items = (data || []).map((row: any) => {
    const mem = Array.isArray(row.organization_memberships)
      ? row.organization_memberships[0]
      : row.organization_memberships;
    const profile = Array.isArray(mem?.profiles) ? mem?.profiles[0] : mem?.profiles;
    const lt = Array.isArray(row.leave_types) ? row.leave_types[0] : row.leave_types;
    return {
      id: row.id,
      membershipId: row.membership_id,
      memberName: profile?.full_name || "Unknown",
      leaveType: lt?.name,
      paid: lt?.paid,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      reason: row.reason,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  return NextResponse.json({ items, types: types || [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: "approved" | "rejected";
  };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  if (auth.role === "manager") {
    const ids = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
    const { data: row } = await auth.service
      .from("leave_requests")
      .select("membership_id")
      .eq("id", body.id)
      .eq("organization_id", auth.organizationId)
      .maybeSingle();
    if (!row || !ids.includes(row.membership_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const { error } = await auth.service
    .from("leave_requests")
    .update({
      status: body.status,
      decided_by: auth.user.id,
      decided_at: new Date().toISOString(),
    })
    .eq("id", body.id)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: leave } = await auth.service
    .from("leave_requests")
    .select("approval_id")
    .eq("id", body.id)
    .maybeSingle();
  if (leave?.approval_id) {
    await auth.service
      .from("approvals")
      .update({
        status: body.status,
        decided_by: auth.user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", leave.approval_id);
  }

  return NextResponse.json({ ok: true });
}
