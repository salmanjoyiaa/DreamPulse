import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { requireOrgFeature } from "../../../_lib/entitlements";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const feature = await requireOrgFeature(auth.service, auth.organizationId, "projects");
  if ("error" in feature) return feature.error;

  const { data: projects, error } = await auth.service
    .from("projects")
    .select("id, code, name, status, estimated_hours, created_at")
    .eq("organization_id", auth.organizationId)
    .order("name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: assignments } = await auth.service
    .from("project_assignments")
    .select("id, project_id, membership_id, starts_at, ends_at")
    .eq("organization_id", auth.organizationId)
    .is("ends_at", null);

  return NextResponse.json({
    projects: projects || [],
    assignments: assignments || [],
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const feature = await requireOrgFeature(auth.service, auth.organizationId, "projects");
  if ("error" in feature) return feature.error;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "create";

  if (action === "assign") {
    const projectId = String(body.projectId || "");
    const membershipId = String(body.membershipId || "");
    if (!projectId || !membershipId) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    }
    const { data, error } = await auth.service
      .from("project_assignments")
      .insert({
        organization_id: auth.organizationId,
        project_id: projectId,
        membership_id: membershipId,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (action === "unassign") {
    const assignmentId = String(body.assignmentId || "");
    if (!assignmentId) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    const { error } = await auth.service
      .from("project_assignments")
      .update({ ends_at: new Date().toISOString() })
      .eq("id", assignmentId)
      .eq("organization_id", auth.organizationId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const name = String(body.name || "").trim();
  const code =
    String(body.code || "")
      .trim()
      .toUpperCase() || name.slice(0, 8).toUpperCase().replace(/\s+/g, "-");
  if (!name) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data, error } = await auth.service
    .from("projects")
    .insert({
      organization_id: auth.organizationId,
      name,
      code,
      status: "active",
      estimated_hours: typeof body.estimatedHours === "number" ? body.estimatedHours : null,
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, project: data });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });
  const updates: Record<string, unknown> = {};
  if (typeof body.name === "string") updates.name = body.name.trim();
  if (typeof body.status === "string") updates.status = body.status;
  if (typeof body.estimatedHours === "number") updates.estimated_hours = body.estimatedHours;
  const { error } = await auth.service
    .from("projects")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", auth.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });
  const { error } = await auth.service
    .from("projects")
    .update({ status: "archived" })
    .eq("id", id)
    .eq("organization_id", auth.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
