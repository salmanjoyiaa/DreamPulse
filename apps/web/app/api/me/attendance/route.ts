import { NextResponse } from "next/server";
import { requireAuthedMembership } from "../../../_lib/admin-session";

function mapStatus(raw: string | null | undefined): "working" | "manual_break" | "clocked_out" {
  if (!raw || raw === "offline" || raw === "clocked_out") return "clocked_out";
  if (raw === "on_break" || raw === "manual_break" || raw === "auto_break") return "manual_break";
  return "working";
}

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const orgId = auth.organizationId;
  const membershipId = auth.membershipId;
  const day = new Date().toISOString().slice(0, 10);

  const [{ data: open }, { data: assignment }, { data: summary }] = await Promise.all([
    auth.service
      .from("attendance_sessions")
      .select("id, status, state, started_at, project_id, projects(name)")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .is("ended_at", null)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    auth.service
      .from("shift_assignments")
      .select("template_id, shift_templates(goal_seconds, start_time, end_time)")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .lte("effective_from", day)
      .or(`effective_to.is.null,effective_to.gte.${day}`)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    auth.service
      .from("daily_employee_summaries")
      .select("active_seconds, break_seconds, interaction_pct")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .eq("day", day)
      .maybeSingle(),
  ]);

  const tmpl = Array.isArray(assignment?.shift_templates)
    ? assignment?.shift_templates[0]
    : assignment?.shift_templates;
  const project = Array.isArray(open?.projects) ? open?.projects[0] : open?.projects;
  const rawStatus = (open as { status?: string; state?: string } | null)?.status
    || (open as { status?: string; state?: string } | null)?.state;

  return NextResponse.json({
    status: mapStatus(rawStatus),
    projectId: open?.project_id || null,
    projectName: (project as { name?: string } | null)?.name || null,
    startedAt: open?.started_at || null,
    workedSeconds: summary?.active_seconds || 0,
    breakSeconds: summary?.break_seconds || 0,
    goalSeconds: (tmpl as { goal_seconds?: number } | null)?.goal_seconds || 7.5 * 3600,
    interactionPct: Math.round(Number(summary?.interaction_pct) || 0),
  });
}
