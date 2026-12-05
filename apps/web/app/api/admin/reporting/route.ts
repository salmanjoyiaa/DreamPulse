import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdminSession } from "../../../_lib/admin-session";

const schema = z.object({
  managerMembershipId: z.string().uuid(),
  reportMembershipId: z.string().uuid(),
});

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("reporting_relationships")
    .select("id, manager_membership_id, report_membership_id, created_at")
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ relationships: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const ids = [parsed.data.managerMembershipId, parsed.data.reportMembershipId];
  const { data: members } = await auth.service
    .from("organization_memberships")
    .select("id")
    .eq("organization_id", auth.organizationId)
    .in("id", ids);
  if ((members || []).length !== 2) {
    return NextResponse.json({ error: "invalid_memberships" }, { status: 400 });
  }

  const { data, error } = await auth.service
    .from("reporting_relationships")
    .upsert(
      {
        organization_id: auth.organizationId,
        manager_membership_id: parsed.data.managerMembershipId,
        report_membership_id: parsed.data.reportMembershipId,
      },
      { onConflict: "manager_membership_id,report_membership_id" },
    )
    .select("id, manager_membership_id, report_membership_id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ relationship: data });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const { error } = await auth.service
    .from("reporting_relationships")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
