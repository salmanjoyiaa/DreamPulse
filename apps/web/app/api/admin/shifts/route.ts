import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { requireOrgFeature } from "../../../_lib/entitlements";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const feature = await requireOrgFeature(auth.service, auth.organizationId, "basic_shifts");
  if ("error" in feature) return feature.error;

  const [templates, assignments] = await Promise.all([
    auth.service
      .from("shift_templates")
      .select("*")
      .eq("organization_id", auth.organizationId)
      .order("name"),
    auth.service
      .from("shift_assignments")
      .select(
        `
        id, membership_id, template_id, effective_from, effective_to,
        organization_memberships ( profiles ( full_name ) ),
        shift_templates ( name, start_time, end_time, goal_seconds )
      `,
      )
      .eq("organization_id", auth.organizationId)
      .order("effective_from", { ascending: false }),
  ]);

  if (templates.error) return NextResponse.json({ error: templates.error.message }, { status: 500 });
  if (assignments.error) {
    return NextResponse.json({ error: assignments.error.message }, { status: 500 });
  }

  return NextResponse.json({
    templates: templates.data || [],
    assignments: (assignments.data || []).map((row: any) => {
      const mem = Array.isArray(row.organization_memberships)
        ? row.organization_memberships[0]
        : row.organization_memberships;
      const profile = Array.isArray(mem?.profiles) ? mem?.profiles[0] : mem?.profiles;
      const tmpl = Array.isArray(row.shift_templates) ? row.shift_templates[0] : row.shift_templates;
      return {
        id: row.id,
        membershipId: row.membership_id,
        templateId: row.template_id,
        memberName: profile?.full_name || "Unknown",
        templateName: tmpl?.name,
        startTime: tmpl?.start_time,
        endTime: tmpl?.end_time,
        goalSeconds: tmpl?.goal_seconds,
        effectiveFrom: row.effective_from,
        effectiveTo: row.effective_to,
      };
    }),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const feature = await requireOrgFeature(auth.service, auth.organizationId, "basic_shifts");
  if ("error" in feature) return feature.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "template";

  if (action === "assign") {
    const membershipId = String(body.membershipId || "");
    const templateId = String(body.templateId || "");
    if (!membershipId || !templateId) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    }
    const { data, error } = await auth.service
      .from("shift_assignments")
      .insert({
        organization_id: auth.organizationId,
        membership_id: membershipId,
        template_id: templateId,
        effective_from: body.effectiveFrom || new Date().toISOString().slice(0, 10),
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id });
  }

  const name = String(body.name || "").trim();
  const startTime = String(body.startTime || "");
  const endTime = String(body.endTime || "");
  if (!name || !startTime || !endTime) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const startParts = startTime.split(":").map(Number);
  const endParts = endTime.split(":").map(Number);
  let goal =
    typeof body.goalSeconds === "number"
      ? body.goalSeconds
      : (endParts[0] * 3600 + endParts[1] * 60) - (startParts[0] * 3600 + startParts[1] * 60);
  if (goal <= 0) goal += 24 * 3600;

  const { data, error } = await auth.service
    .from("shift_templates")
    .insert({
      organization_id: auth.organizationId,
      name,
      start_time: startTime,
      end_time: endTime,
      timezone: String(body.timezone || "UTC"),
      goal_seconds: goal,
      break_minutes: Number(body.breakMinutes || 0),
      department_id: body.departmentId || null,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, template: data });
}

function computeGoalSeconds(startTime: string, endTime: string, goalSeconds?: number) {
  if (typeof goalSeconds === "number" && goalSeconds > 0) return goalSeconds;
  const startParts = startTime.split(":").map(Number);
  const endParts = endTime.split(":").map(Number);
  let goal =
    endParts[0] * 3600 + endParts[1] * 60 - (startParts[0] * 3600 + startParts[1] * 60);
  if (goal <= 0) goal += 24 * 3600;
  return goal;
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  const feature = await requireOrgFeature(auth.service, auth.organizationId, "basic_shifts");
  if ("error" in feature) return feature.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const { data: existing, error: fetchErr } = await auth.service
    .from("shift_templates")
    .select("start_time, end_time, goal_seconds")
    .eq("id", id)
    .eq("organization_id", auth.organizationId)
    .maybeSingle();
  if (fetchErr || !existing) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
  const startTime =
    typeof body.startTime === "string" && body.startTime
      ? body.startTime
      : String(existing.start_time).slice(0, 5);
  const endTime =
    typeof body.endTime === "string" && body.endTime
      ? body.endTime
      : String(existing.end_time).slice(0, 5);
  if (typeof body.startTime === "string") updates.start_time = body.startTime;
  if (typeof body.endTime === "string") updates.end_time = body.endTime;
  if (
    typeof body.goalSeconds === "number" ||
    typeof body.startTime === "string" ||
    typeof body.endTime === "string"
  ) {
    updates.goal_seconds = computeGoalSeconds(
      startTime,
      endTime,
      typeof body.goalSeconds === "number" ? body.goalSeconds : undefined,
    );
  }
  if (typeof body.breakMinutes === "number" && body.breakMinutes >= 0) {
    updates.break_minutes = body.breakMinutes;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "no_updates" }, { status: 400 });
  }

  const { data, error } = await auth.service
    .from("shift_templates")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", auth.organizationId)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, template: data });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const id = request.nextUrl.searchParams.get("id");
  const kind = request.nextUrl.searchParams.get("kind") || "template";
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const table = kind === "assignment" ? "shift_assignments" : "shift_templates";
  const { error } = await auth.service
    .from(table)
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
