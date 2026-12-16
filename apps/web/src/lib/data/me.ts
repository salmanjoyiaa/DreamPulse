import "server-only";
import { addDays, dayBounds, dailyGoalSeconds, hhmm, localDate, parseHHMM, startOfWeek, weekdayOf, zonedTime, type Entry } from "@dreampulse/core";
import { CAPTURES_BUCKET, type DreamPulseClient, type MembershipContext, type Row } from "@dreampulse/db";

export type ShiftToday = { name: string; start: string; end: string; breakMinutes: number; startAt: number; endAt: number; goalSeconds: number } | null;
export type ProjectLite = Pick<Row<"projects">, "id" | "code" | "name" | "color" | "budget_hours" | "status">;

export type TodayData = {
  tz: string;
  today: string;
  now: number;
  open: Row<"time_entries"> | null;
  entries: Entry[];
  rawEntries: Row<"time_entries">[];
  shift: ShiftToday;
  projects: (ProjectLite & { todaySeconds: number; totalSeconds: number })[];
  totals: { work: number; break: number; auto_break: number; idle: number; logged: number; unlogged: number };
  firstIn: number | null;
  breaks: { kind: string; start: number; end: number | null }[];
  coverage: number | null;
  /** Keyboard and mouse activity per half hour, from the start of the shift until now. */
  activity: { label: string; end: string; active: number; seconds: number }[];
  policy: Row<"capture_policies"> | null;
  acknowledged: boolean;
  week: { date: string; label: string; seconds: number }[];
  captures: { id: string; at: string; url: string | null; skipped: string | null; app: string | null }[];
};

export async function shiftFor(sb: DreamPulseClient, company: MembershipContext, userId: string, day: string): Promise<ShiftToday> {
  const { data } = await sb
    .from("shift_assignments")
    .select("effective_from, effective_to, shift:shifts(name, starts_at, ends_at, break_minutes, weekdays)")
    .eq("company_id", company.company_id)
    .eq("user_id", userId)
    .lte("effective_from", day)
    .or(`effective_to.is.null,effective_to.gte.${day}`);
  const wd = weekdayOf(day);
  const match = (data ?? []).map((a) => a.shift).find((s) => s && (s.weekdays as number[]).includes(wd));
  if (!match) return null;
  const startMin = parseHHMM(match.starts_at.slice(0, 5));
  let endMin = parseHHMM(match.ends_at.slice(0, 5));
  if (endMin <= startMin) endMin += 1440;
  return {
    name: match.name,
    start: match.starts_at.slice(0, 5),
    end: match.ends_at.slice(0, 5),
    breakMinutes: match.break_minutes,
    startAt: zonedTime(day, startMin, company.timezone).getTime(),
    endAt: zonedTime(day, endMin, company.timezone).getTime(),
    goalSeconds: dailyGoalSeconds(startMin, endMin, match.break_minutes),
  };
}

/** Projects the user may log to: direct assignments plus their teams' assignments. */
export async function assignedProjects(sb: DreamPulseClient, company: MembershipContext, userId: string): Promise<ProjectLite[]> {
  const { data: teams } = await sb.from("team_members").select("team_id").eq("company_id", company.company_id).eq("user_id", userId);
  const teamIds = (teams ?? []).map((t) => t.team_id);
  const filter = teamIds.length ? `user_id.eq.${userId},team_id.in.(${teamIds.join(",")})` : `user_id.eq.${userId}`;
  const { data } = await sb
    .from("project_assignments")
    .select("project:projects(id, code, name, color, budget_hours, status)")
    .eq("company_id", company.company_id)
    .or(filter);
  const seen = new Map<string, ProjectLite>();
  for (const row of data ?? []) if (row.project && row.project.status !== "archived") seen.set(row.project.id, row.project);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function toEntry(e: Pick<Row<"time_entries">, "kind" | "started_at" | "ended_at">): Entry {
  return { kind: e.kind as Entry["kind"], start: Date.parse(e.started_at), end: e.ended_at ? Date.parse(e.ended_at) : null };
}

export function secondsOf(e: Pick<Row<"time_entries">, "started_at" | "ended_at">, from: number, to: number, now: number): number {
  const s = Math.max(Date.parse(e.started_at), from);
  const end = Math.min(e.ended_at ? Date.parse(e.ended_at) : now, to);
  return Math.max(0, Math.round((end - s) / 1000));
}

export async function loadToday(sb: DreamPulseClient, company: MembershipContext, userId: string, opts: { captures?: boolean } = {}): Promise<TodayData> {
  const tz = company.timezone;
  const now = Date.now();
  const today = localDate(now, tz);
  const { start, end } = dayBounds(today, tz);
  const weekStart = startOfWeek(today);
  const C = company.company_id;

  const [entriesRes, openRes, shift, projects, policyRes, weekRes, samplesRes, totalsRes] = await Promise.all([
    sb
      .from("time_entries")
      .select("*")
      .eq("company_id", C)
      .eq("user_id", userId)
      .lt("started_at", end.toISOString())
      .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
      .order("started_at"),
    sb.from("time_entries").select("*").eq("user_id", userId).is("ended_at", null).maybeSingle(),
    shiftFor(sb, company, userId, today),
    assignedProjects(sb, company, userId),
    sb.from("capture_policies").select("*").eq("company_id", C).eq("status", "active").maybeSingle(),
    sb.from("attendance_days").select("work_date, work_seconds").eq("company_id", C).eq("user_id", userId).gte("work_date", weekStart).lte("work_date", addDays(weekStart, 6)),
    sb.from("activity_samples").select("started_at, seconds, active_seconds").eq("company_id", C).eq("user_id", userId).gte("started_at", start.toISOString()),
    sb.from("time_entries").select("project_id, started_at, ended_at").eq("company_id", C).eq("user_id", userId).eq("kind", "work").not("project_id", "is", null),
  ]);

  const rawEntries = entriesRes.data ?? [];
  const entries = rawEntries.map(toEntry);
  const totals = { work: 0, break: 0, auto_break: 0, idle: 0, logged: 0, unlogged: 0 };
  const byProject = new Map<string, number>();
  for (const e of rawEntries) {
    const s = secondsOf(e, start.getTime(), end.getTime(), now);
    totals[e.kind as keyof typeof totals] += s;
    if (e.kind === "work") {
      if (e.project_id) {
        totals.logged += s;
        byProject.set(e.project_id, (byProject.get(e.project_id) ?? 0) + s);
      } else totals.unlogged += s;
    }
  }
  const allTime = new Map<string, number>();
  for (const e of totalsRes.data ?? []) {
    if (!e.project_id) continue;
    allTime.set(e.project_id, (allTime.get(e.project_id) ?? 0) + secondsOf(e, 0, Infinity, now));
  }

  const policy = policyRes.data ?? null;
  let acknowledged = true;
  if (policy?.require_acknowledgement) {
    const { data } = await sb.from("policy_acknowledgements").select("policy_id").eq("policy_id", policy.id).eq("user_id", userId).maybeSingle();
    acknowledged = !!data;
  }

  const weekMap = new Map((weekRes.data ?? []).map((d) => [d.work_date, d.work_seconds]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const live = date === today ? totals.work : (weekMap.get(date) ?? 0);
    return { date, label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]!, seconds: live };
  });

  const samples = samplesRes.data ?? [];
  const sampleTotal = samples.reduce((s, r) => s + r.seconds, 0);
  const coverage = sampleTotal > 0 ? Math.round((samples.reduce((s, r) => s + r.active_seconds, 0) / sampleTotal) * 100) : null;

  const SLOT = 1_800_000;
  const first = Math.min(shift?.startAt ?? Infinity, rawEntries.length ? Math.max(start.getTime(), Date.parse(rawEntries[0]!.started_at)) : Infinity, now - 4 * 3600_000);
  const last = Math.max(shift?.endAt ?? 0, now);
  const activity: TodayData["activity"] = [];
  for (let at = Math.max(start.getTime(), Math.floor(first / SLOT) * SLOT); at < Math.min(last, end.getTime()); at += SLOT) {
    const inSlot = samples.filter((x) => Date.parse(x.started_at) >= at && Date.parse(x.started_at) < at + SLOT);
    activity.push({ label: hhmm(at, tz), end: hhmm(at + SLOT, tz), active: inSlot.reduce((n, x) => n + x.active_seconds, 0), seconds: inSlot.reduce((n, x) => n + x.seconds, 0) });
  }

  let captures: TodayData["captures"] = [];
  if (opts.captures !== false) {
    const { data } = await sb
      .from("captures")
      .select("id, captured_at, storage_path, skipped_reason, app_name")
      .eq("company_id", C)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("captured_at", { ascending: false })
      .limit(6);
    const rows = data ?? [];
    const paths = rows.map((r) => r.storage_path).filter((p): p is string => !!p);
    const signed = paths.length ? (await sb.storage.from(CAPTURES_BUCKET).createSignedUrls(paths, 300)).data ?? [] : [];
    const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));
    captures = rows.map((r) => ({ id: r.id, at: r.captured_at, url: r.storage_path ? (urlOf.get(r.storage_path) ?? null) : null, skipped: r.skipped_reason, app: r.app_name }));
  }

  return {
    tz,
    today,
    now,
    open: openRes.data ?? null,
    entries,
    rawEntries,
    shift,
    projects: projects.map((p) => ({ ...p, todaySeconds: byProject.get(p.id) ?? 0, totalSeconds: allTime.get(p.id) ?? 0 })),
    totals,
    firstIn: rawEntries.length ? Date.parse(rawEntries[0]!.started_at) : null,
    breaks: rawEntries.filter((e) => e.kind === "break" || e.kind === "auto_break").map((e) => ({ kind: e.kind, start: Date.parse(e.started_at), end: e.ended_at ? Date.parse(e.ended_at) : null })),
    coverage,
    activity,
    policy,
    acknowledged,
    week,
    captures,
  };
}

export type MyReport = {
  worked: number;
  workedToday: number;
  goal: number;
  breaks: number;
  daysWorked: number;
  lateDays: number;
  leaveDays: number;
  apps: { name: string; seconds: number }[];
  sites: { name: string; seconds: number }[];
};

/** One person's own totals between two local dates (inclusive), from the daily roll-up. */
export async function loadMyReport(sb: DreamPulseClient, companyId: string, userId: string, from: string, to: string): Promise<MyReport> {
  const [days, usage] = await Promise.all([
    sb.from("attendance_days").select("work_date, first_in, work_seconds, break_seconds, goal_seconds, late_minutes, status").eq("company_id", companyId).eq("user_id", userId).gte("work_date", from).lte("work_date", to),
    sb.rpc("activity_summary", { p_company: companyId, p_from: from, p_to: to, p_user: userId }),
  ]);
  const rows = days.data ?? [];
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + pick(r), 0);
  const used = (usage.data ?? { apps: [], sites: [] }) as unknown as Pick<MyReport, "apps" | "sites">;
  const clean = (list: MyReport["apps"]) => list.map((x) => ({ name: x.name, seconds: Number(x.seconds) }));
  return {
    worked: sum((r) => r.work_seconds),
    workedToday: rows.find((r) => r.work_date === to)?.work_seconds ?? 0,
    goal: sum((r) => (r.status === "leave" ? 0 : r.goal_seconds)),
    breaks: sum((r) => r.break_seconds),
    daysWorked: rows.filter((r) => r.first_in).length,
    lateDays: rows.filter((r) => r.late_minutes > 0).length,
    leaveDays: rows.filter((r) => r.status === "leave").length,
    apps: clean(used.apps),
    sites: clean(used.sites),
  };
}
