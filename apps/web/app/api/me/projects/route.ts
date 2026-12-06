import { NextResponse } from "next/server";
import { requireAuthedMembership } from "../../../_lib/admin-session";

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("project_assignments")
    .select("id, project_id, starts_at, projects ( id, code, name, status )")
    .eq("organization_id", auth.organizationId)
    .eq("membership_id", auth.membershipId)
    .is("ends_at", null);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const projects = (data || [])
    .map((row: any) => {
      const p = Array.isArray(row.projects) ? row.projects[0] : row.projects;
      if (!p || p.status === "archived") return null;
      return {
        assignmentId: row.id,
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
      };
    })
    .filter(Boolean);

  const { data: shift } = await auth.service
    .from("shift_assignments")
    .select("shift_templates ( name, start_time, end_time, goal_seconds, timezone )")
    .eq("membership_id", auth.membershipId)
    .lte("effective_from", new Date().toISOString().slice(0, 10))
    .or(`effective_to.is.null,effective_to.gte.${new Date().toISOString().slice(0, 10)}`)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  const tmpl = shift
    ? Array.isArray(shift.shift_templates)
      ? shift.shift_templates[0]
      : shift.shift_templates
    : null;

  return NextResponse.json({
    projects,
    shift: tmpl
      ? {
          name: tmpl.name,
          startTime: tmpl.start_time,
          endTime: tmpl.end_time,
          goalSeconds: tmpl.goal_seconds,
          timezone: tmpl.timezone,
        }
      : null,
  });
}
