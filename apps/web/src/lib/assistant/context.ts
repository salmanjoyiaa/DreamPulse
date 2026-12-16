import "server-only";
import { addDays, hm } from "@dreampulse/core";
import type { DreamPulseClient, MembershipContext } from "@dreampulse/db";
import { loadToday } from "../data/me";

const h = (s: number | null | undefined) => hm(Number(s ?? 0), { short: true });

/**
 * Everything the assistant may know: the signed-in person's own records in one company.
 * Every query filters by user_id AND runs on the person's own session, so row-level security
 * would refuse other people's rows even if a filter were wrong. Nobody else's data is ever loaded,
 * so no prompt can make the model reveal it. Window titles, capture images and URLs are never included.
 */
export async function assistantContext(sb: DreamPulseClient, company: MembershipContext, userId: string, name: string) {
  const C = company.company_id;
  const d = await loadToday(sb, company, userId);
  const from30 = addDays(d.today, -30);
  const from7 = addDays(d.today, -7);
  const year = Number(d.today.slice(0, 4));

  const policy = d.policy;
  const [days, balances, leave, corrections, apps] = await Promise.all([
    sb.from("attendance_days").select("work_date, status, first_in, last_out, work_seconds, break_seconds, idle_seconds, goal_seconds, late_minutes").eq("company_id", C).eq("user_id", userId).gte("work_date", from30).order("work_date", { ascending: false }).limit(31),
    sb.from("leave_balances").select("entitled_days, used_days, year, type:leave_types(name)").eq("company_id", C).eq("user_id", userId).eq("year", year),
    sb.from("leave_requests").select("starts_on, ends_on, days, status, type:leave_types(name)").eq("company_id", C).eq("user_id", userId).order("starts_on", { ascending: false }).limit(10),
    sb.from("time_corrections").select("work_date, status, reason").eq("company_id", C).eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
    sb.from("app_usage").select("app_name, seconds").eq("company_id", C).eq("user_id", userId).gte("day", from7).limit(2000),
  ]);

  const appTotals = new Map<string, number>();
  for (const a of apps.data ?? []) appTotals.set(a.app_name, (appTotals.get(a.app_name) ?? 0) + a.seconds);
  const t = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-GB", { timeZone: d.tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)) : null);
  const status = d.open ? (d.open.kind === "work" ? "working" : d.open.kind === "idle" ? "paused" : "on a break") : "not clocked in";

  return {
    person: { name, company: company.company_name, role: company.role, timezone: d.tz, today: d.today },
    now: { status, first_in_today: d.firstIn ? t(new Date(d.firstIn).toISOString()) : null, worked_today: h(d.totals.work), breaks_today: h(d.totals.break + d.totals.auto_break), paused_today: h(d.totals.idle), unlogged_to_project_today: h(d.totals.unlogged) },
    shift_today: d.shift ? { name: d.shift.name, start: d.shift.start, end: d.shift.end, break_minutes: d.shift.breakMinutes, daily_goal: h(d.shift.goalSeconds) } : null,
    this_week: d.week.map((w) => ({ day: w.label, date: w.date, worked: h(w.seconds) })),
    projects: d.projects.map((p) => ({ name: p.name, code: p.code, today: h(p.todaySeconds), total: h(p.totalSeconds), monthly_budget_hours: p.budget_hours })),
    last_30_days: (days.data ?? []).map((x) => ({ date: x.work_date, status: x.status, in: t(x.first_in), out: t(x.last_out), worked: h(x.work_seconds), goal: h(x.goal_seconds), breaks: h(x.break_seconds), late_minutes: x.late_minutes })),
    leave_balances: (balances.data ?? []).map((b) => ({ type: b.type?.name, entitled_days: Number(b.entitled_days), used_days: Number(b.used_days), remaining_days: Number(b.entitled_days) - Number(b.used_days) })),
    leave_requests: (leave.data ?? []).map((l) => ({ type: l.type?.name, from: l.starts_on, to: l.ends_on, days: Number(l.days), status: l.status })),
    time_corrections: corrections.data ?? [],
    top_apps_last_7_days: [...appTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([app, s]) => ({ app, time: h(s) })),
    capture_policy: policy
      ? {
          version: policy.version,
          screen_captures: policy.screenshots_enabled,
          captures_taken_at: policy.screenshots_enabled ? "clock-in, clock-out and every interval while working" : null,
          capture_every_minutes: policy.screenshots_enabled ? policy.capture_interval_minutes : null,
          private_windows_skipped: policy.skip_private_windows,
          apps_tracked: policy.track_apps,
          website_domains_tracked: policy.track_websites,
          idle_warning_after_minutes: Math.round(policy.idle_warning_seconds / 60),
          automatic_break_after_minutes: Math.round(policy.auto_break_seconds / 60),
          capture_retention_days: policy.retention_days,
        }
      : null,
  };
}
