import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdminSession } from "../../../_lib/admin-session";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  departmentId: z.string().uuid().nullable().optional(),
  managerMembershipId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const { data: teams, error } = await auth.service
    .from("teams")
    .select("id, name, department_id, manager_membership_id, created_at")
    .eq("organization_id", auth.organizationId)
    .order("name");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const teamIds = (teams || []).map((t) => t.id);
  let memberships: { team_id: string; membership_id: string }[] = [];
  if (teamIds.length) {
    const { data: tm } = await auth.service
      .from("team_memberships")
      .select("team_id, membership_id")
      .in("team_id", teamIds);
    memberships = tm || [];
  }

  const enriched = (teams || []).map((t) => ({
    ...t,
    memberIds: memberships.filter((m) => m.team_id === t.id).map((m) => m.membership_id),
    memberCount: memberships.filter((m) => m.team_id === t.id).length,
  }));

  return NextResponse.json({ teams: enriched });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data, error } = await auth.service
    .from("teams")
    .insert({
      organization_id: auth.organizationId,
      name: parsed.data.name,
      department_id: parsed.data.departmentId || null,
      manager_membership_id: parsed.data.managerMembershipId || null,
    })
    .select("id, name, department_id, manager_membership_id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ team: data });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(80).optional(),
  departmentId: z.string().uuid().nullable().optional(),
  managerMembershipId: z.string().uuid().nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { id, name, departmentId, managerMembershipId } = parsed.data;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (departmentId !== undefined) updates.department_id = departmentId;
  if (managerMembershipId !== undefined) updates.manager_membership_id = managerMembershipId;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "no_updates" }, { status: 400 });
  }

  const { data, error } = await auth.service
    .from("teams")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", auth.organizationId)
    .select("id, name, department_id, manager_membership_id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, team: data });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const { error } = await auth.service
    .from("teams")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
