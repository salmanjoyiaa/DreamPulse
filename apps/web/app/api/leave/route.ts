import { NextRequest, NextResponse } from "next/server";
import { requireAuthedMembership } from "../../_lib/admin-session";

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const [{ data: types }, { data: mine, error }] = await Promise.all([
    auth.service
      .from("leave_types")
      .select("id, name, paid")
      .eq("organization_id", auth.organizationId)
      .eq("is_active", true),
    auth.service
      .from("leave_requests")
      .select("id, leave_type_id, starts_on, ends_on, reason, status, created_at, leave_types ( name )")
      .eq("membership_id", auth.membershipId)
      .order("created_at", { ascending: false }),
  ]);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    types: types || [],
    requests: (mine || []).map((row: any) => ({
      id: row.id,
      leaveTypeId: row.leave_type_id,
      leaveType: Array.isArray(row.leave_types) ? row.leave_types[0]?.name : row.leave_types?.name,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      reason: row.reason,
      status: row.status,
      createdAt: row.created_at,
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const leaveTypeId = String(body.leaveTypeId || "");
  const startsOn = String(body.startsOn || "");
  const endsOn = String(body.endsOn || "");
  const reason = String(body.reason || "").trim();
  if (!leaveTypeId || !startsOn || !endsOn) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const { data: approval, error: appErr } = await auth.service
    .from("approvals")
    .insert({
      organization_id: auth.organizationId,
      membership_id: auth.membershipId,
      requested_by: auth.user.id,
      approval_type: "leave",
      status: "open",
      detail: `Leave ${startsOn} → ${endsOn}${reason ? `: ${reason}` : ""}`,
    })
    .select("id")
    .single();
  if (appErr) return NextResponse.json({ error: appErr.message }, { status: 500 });

  const { data, error } = await auth.service
    .from("leave_requests")
    .insert({
      organization_id: auth.organizationId,
      membership_id: auth.membershipId,
      leave_type_id: leaveTypeId,
      starts_on: startsOn,
      ends_on: endsOn,
      reason,
      status: "open",
      approval_id: approval.id,
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}
