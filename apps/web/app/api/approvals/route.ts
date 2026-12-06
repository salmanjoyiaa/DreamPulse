import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../_lib/admin-session";
import { managerScopedMembershipIds } from "../../_lib/manager-scope";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  let query = auth.service
    .from("approvals")
    .select(
      `
      id,
      membership_id,
      approval_type,
      status,
      detail,
      created_at,
      organization_memberships (
        profiles ( full_name )
      )
    `,
    )
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
    .limit(100);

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

  const items = (data || []).map((row: any) => {
    const membership = Array.isArray(row.organization_memberships)
      ? row.organization_memberships[0]
      : row.organization_memberships;
    const profile = Array.isArray(membership?.profiles)
      ? membership?.profiles[0]
      : membership?.profiles;
    return {
      id: row.id,
      membershipId: row.membership_id,
      member: profile?.full_name || "Unknown",
      type: row.approval_type,
      detail: row.detail,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const body = (await request.json()) as { id?: string; status?: "approved" | "rejected" };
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
      .from("approvals")
      .select("membership_id")
      .eq("id", body.id)
      .eq("organization_id", auth.organizationId)
      .maybeSingle();
    if (!row || !ids.includes(row.membership_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const { error } = await auth.service
    .from("approvals")
    .update({
      status: body.status,
      decided_by: auth.user.id,
      decided_at: new Date().toISOString(),
    })
    .eq("id", body.id)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await auth.service
    .from("leave_requests")
    .update({
      status: body.status,
      decided_by: auth.user.id,
      decided_at: new Date().toISOString(),
    })
    .eq("approval_id", body.id)
    .eq("organization_id", auth.organizationId);

  return NextResponse.json({ ok: true });
}
