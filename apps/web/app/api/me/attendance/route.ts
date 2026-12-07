import { NextResponse } from "next/server";
import { requireAuthedMembership } from "../../../_lib/admin-session";

function dayBounds(day: string) {
  return { start: `${day}T00:00:00.000Z`, end: `${day}T23:59:59.999Z` };
}

function mapStatus(raw: string | null | undefined): "working" | "manual_break" | "clocked_out" {
  if (!raw || raw === "offline" || raw === "clocked_out") return "clocked_out";
  const s = raw.toLowerCase();
  if (
    s.includes("break") ||
    s === "on_break" ||
    s === "pause" ||
    s === "auto_idle_break" ||
    s === "manual_break"
  ) {
    return "manual_break";
  }
  return "working";
}

function intervalSeconds(startedAt: string, endedAt: string | null | undefined, nowMs: number) {
  const start = new Date(startedAt).getTime();
  const end = endedAt ? new Date(endedAt).getTime() : nowMs;
  return Math.max(0, Math.floor((end - start) / 1000));
}

function weekLabels(ref: Date): { date: string; label: string }[] {
  const d = new Date(ref);
  const day = d.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + mondayOffset));
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels.map((label, i) => {
    const dt = new Date(monday);
    dt.setUTCDate(monday.getUTCDate() + i);
    return { label, date: dt.toISOString().slice(0, 10) };
  });
}

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const orgId = auth.organizationId;
  const membershipId = auth.membershipId;
  const day = new Date().toISOString().slice(0, 10);
  const bounds = dayBounds(day);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const week = weekLabels(new Date());
  const weekStart = week[0].date;
  const weekEnd = week[6].date;

  const [
    { data: open },
    { data: assignment },
    { data: summary },
    { data: live },
    { data: intervals },
    { data: sessionsToday },
    { data: weeklyRows },
  ] = await Promise.all([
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
      .select("template_id, shift_templates(name, goal_seconds, start_time, end_time, timezone)")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .lte("effective_from", day)
      .or(`effective_to.is.null,effective_to.gte.${day}`)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    auth.service
      .from("daily_employee_summaries")
      .select("net_work_seconds, logged_seconds, unlogged_seconds, break_seconds, goal_seconds")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .eq("work_date", day)
      .maybeSingle(),
    auth.service
      .from("member_live_status")
      .select("status, current_project_id, interaction_pct, projects(name)")
      .eq("membership_id", membershipId)
      .maybeSingle(),
    auth.service
      .from("work_intervals")
      .select(
        "id, project_id, started_at, ended_at, is_break, break_kind, validation_status, projects(name)",
      )
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .gte("started_at", bounds.start)
      .lte("started_at", bounds.end)
      .order("started_at", { ascending: true }),
    auth.service
      .from("attendance_sessions")
      .select("started_at")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .gte("started_at", bounds.start)
      .lte("started_at", bounds.end)
      .order("started_at", { ascending: true })
      .limit(1),
    auth.service
      .from("daily_employee_summaries")
      .select("work_date, net_work_seconds")
      .eq("organization_id", orgId)
      .eq("membership_id", membershipId)
      .gte("work_date", weekStart)
      .lte("work_date", weekEnd),
  ]);

  const tmpl = Array.isArray(assignment?.shift_templates)
    ? assignment?.shift_templates[0]
    : assignment?.shift_templates;

  const openProject = Array.isArray(open?.projects) ? open?.projects[0] : open?.projects;
  const liveProject = Array.isArray(live?.projects) ? live?.projects[0] : live?.projects;
  const rawStatus =
    (open as { status?: string; state?: string } | null)?.status ||
    (open as { status?: string; state?: string } | null)?.state ||
    live?.status;

  const status = open ? mapStatus(rawStatus) : "clocked_out";
  const projectId =
    open?.project_id || live?.current_project_id || null;
  const projectName =
    (openProject as { name?: string } | null)?.name ||
    (liveProject as { name?: string } | null)?.name ||
    null;

  const accepted = (intervals || []).filter(
    (row) => !row.is_break && (row.validation_status === "accepted" || !row.validation_status),
  );
  const breakRows = (intervals || []).filter((row) => row.is_break);

  let netWorkSeconds = 0;
  let loggedSeconds = 0;
  let unloggedSeconds = 0;
  let breakSeconds = 0;

  const projectMap = new Map<string | null, { projectId: string | null; name: string; seconds: number }>();

  for (const row of accepted) {
    const sec = intervalSeconds(row.started_at, row.ended_at, nowMs);
    netWorkSeconds += sec;
    const pid = row.project_id as string | null;
    const p = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    const name = (p as { name?: string } | null)?.name || (pid ? "Project" : "Unassigned");
    if (pid) loggedSeconds += sec;
    else unloggedSeconds += sec;
    const key = pid;
    const prev = projectMap.get(key);
    if (prev) prev.seconds += sec;
    else projectMap.set(key, { projectId: pid, name: pid ? name : "Unassigned", seconds: sec });
  }

  for (const row of breakRows) {
    breakSeconds += intervalSeconds(row.started_at, row.ended_at, nowMs);
  }

  if (netWorkSeconds === 0 && summary) {
    netWorkSeconds = summary.net_work_seconds || 0;
    loggedSeconds = summary.logged_seconds || 0;
    unloggedSeconds = summary.unlogged_seconds || 0;
    breakSeconds = summary.break_seconds || 0;
  }

  const goalSeconds =
    (tmpl as { goal_seconds?: number } | null)?.goal_seconds ||
    summary?.goal_seconds ||
    7.5 * 3600;

  const interactionPct = Math.round(Number(live?.interaction_pct) || 0);

  const openWork = accepted.find((row) => !row.ended_at);
  const liveTickFrom =
    status === "working" && openWork ? openWork.started_at : open ? open.started_at : null;

  const clockInAt =
    sessionsToday?.[0]?.started_at ||
    accepted[0]?.started_at ||
    (open?.started_at ?? null);

  const breaks = breakRows.map((row) => {
    const kind = row.break_kind === "auto_idle" ? "auto_idle" : "manual";
    return {
      kind,
      label: kind === "auto_idle" ? "Auto, idle" : "Manual",
      startedAt: row.started_at,
      endedAt: row.ended_at,
      seconds: intervalSeconds(row.started_at, row.ended_at, nowMs),
    };
  });

  const breakCount = {
    manual: breaks.filter((b) => b.kind === "manual").length,
    auto: breaks.filter((b) => b.kind === "auto_idle").length,
  };

  const timeline = [...accepted, ...breakRows]
    .map((row) => ({
      kind: row.is_break ? ("break" as const) : row.project_id ? ("work" as const) : ("unlogged" as const),
      start: row.started_at,
      end: row.ended_at || nowIso,
      projectId: row.project_id as string | null,
    }))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  const weeklyByDate = new Map(
    (weeklyRows || []).map((r) => [r.work_date as string, r.net_work_seconds as number]),
  );
  const weekly = week.map((w) => ({
    ...w,
    netWorkSeconds: weeklyByDate.get(w.date) ?? 0,
    isToday: w.date === day,
  }));
  const hasWeeklyData = weekly.some((w) => w.netWorkSeconds > 0);

  const projectSeconds = [...projectMap.values()].sort((a, b) => b.seconds - a.seconds);

  return NextResponse.json({
    status,
    projectId,
    projectName,
    startedAt: liveTickFrom,
    workedSeconds: netWorkSeconds,
    netWorkSeconds,
    loggedSeconds,
    unloggedSeconds,
    breakSeconds,
    goalSeconds,
    interactionPct,
    serverAt: nowIso,
    shift: tmpl
      ? {
          name: (tmpl as { name?: string }).name || null,
          startTime: (tmpl as { start_time?: string }).start_time || null,
          endTime: (tmpl as { end_time?: string }).end_time || null,
          goalSeconds: (tmpl as { goal_seconds?: number }).goal_seconds || goalSeconds,
          timezone: (tmpl as { timezone?: string }).timezone || null,
        }
      : null,
    clockInAt,
    projectSeconds,
    breaks,
    breakCount,
    timeline,
    weekly: hasWeeklyData ? weekly : [],
  });
}