import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdminSession } from "../../../../../_lib/admin-session";

const bodySchema = z.object({
  membershipIds: z.array(z.string().uuid()).min(1),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ teamId: string }> },
) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const { teamId } = await context.params;

  const { data: team } = await auth.service
    .from("teams")
    .select("id")
    .eq("id", teamId)
    .eq("organization_id", auth.organizationId)
    .maybeSingle();
  if (!team) return NextResponse.json({ error: "team_not_found" }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data: members } = await auth.service
    .from("organization_memberships")
    .select("id")
    .eq("organization_id", auth.organizationId)
    .in("id", parsed.data.membershipIds);

  const validIds = new Set((members || []).map((m) => m.id));
  const rows = parsed.data.membershipIds
    .filter((id) => validIds.has(id))
    .map((membership_id) => ({ team_id: teamId, membership_id }));

  if (!rows.length) return NextResponse.json({ error: "no_valid_members" }, { status: 400 });

  const { error } = await auth.service.from("team_memberships").upsert(rows, {
    onConflict: "team_id,membership_id",
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, added: rows.length });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ teamId: string }> },
) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const { teamId } = await context.params;

  const { data: team } = await auth.service
    .from("teams")
    .select("id")
    .eq("id", teamId)
    .eq("organization_id", auth.organizationId)
    .maybeSingle();
  if (!team) return NextResponse.json({ error: "team_not_found" }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { error } = await auth.service
    .from("team_memberships")
    .delete()
    .eq("team_id", teamId)
    .in("membership_id", parsed.data.membershipIds);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
