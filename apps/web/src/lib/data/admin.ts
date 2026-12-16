import "server-only";
import { signAvatars } from "../avatars";
import { buildSegments, dayBounds, localDate, parseHHMM, weekdayOf, zonedTime, type Segment } from "@dreampulse/core";
import type { DreamPulseClient, MembershipContext, Row } from "@dreampulse/db";
import { secondsOf, toEntry } from "./me";

export type Member = {
  user_id: string;
  /** Signed photo URL, or null to show initials. */
  avatar: string | null;
  name: string;
  email: string | null;
  username: string;
  role: string;
  is_owner: boolean;
  title: string | null;
  department: string | null;
  department_id: string | null;
  status: string;
  joined_at: string;
};

/** `tracked` leaves admins out: they manage the company and do not clock in. */
export async function loadMembers(sb: DreamPulseClient, companyId: string, opts: { includeInactive?: boolean; tracked?: boolean } = {}): Promise<Member[]> {
  let q = sb
    .from("memberships")
    .select("user_id, username, role, is_owner, title, status, joined_at, department_id, department:departments(name), profile:profiles(full_name, email, avatar_path)")
    .eq("company_id", companyId);
  if (!opts.includeInactive) q = q.eq("status", "active");
  if (opts.tracked) q = q.eq("role", "employee");
  const { data } = await q;
  const photos = await signAvatars(sb, (data ?? []).map((m) => m.profile?.avatar_path));
  return (data ?? [])
    .map((m) => ({
      avatar: m.profile?.avatar_path ? (photos.get(m.profile.avatar_path) ?? null) : null,
      user_id: m.user_id,
      name: m.profile?.full_name ?? m.username,
      email: m.profile?.email ?? null,
      username: m.username,
      role: m.role,
      is_owner: m.is_owner,
      title: m.title,
      department: m.department?.name ?? null,
      department_id: m.department_id,
      status: m.status,
      joined_at: m.joined_at,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type Schedule = { user_id: string; shift: string; startAt: number; endAt: number; startMin: number; endMin: number; breakMinutes: number };

/** Each member's scheduled shift on `day` (if any). */
export async function loadSchedules(sb: DreamPulseClient, company: MembershipContext, day: string): Promise<Map<string, Schedule>> {
  const { data } = await sb
    .from("shift_assignments")
    .select("user_id, shift:shifts(name, starts_at, ends_at, break_minutes, weekdays)")
    .eq("company_id", company.company_id)
    .lte("effective_from", day)
    .or(`effective_to.is.null,effective_to.gte.${day}`);
  const wd = weekdayOf(day);
  const out = new Map<string, Schedule>();
  for (const a of data ?? []) {
    const s = a.shift;
    if (!s || !(s.weekdays as number[]).includes(wd) || out.has(a.user_id)) continue;
    const startMin = parseHHMM(s.starts_at.slice(0, 5));
    let endMin = parseHHMM(s.ends_at.slice(0, 5));
    if (endMin <= startMin) endMin += 1440;
    out.set(a.user_id, {
      user_id: a.user_id,
      shift: s.name,
      startMin,
      endMin,
      breakMinutes: s.break_minutes,
      startAt: zonedTime(day, startMin, company.timezone).getTime(),
      endAt: zonedTime(day, endMin, company.timezone).getTime(),
    });
  }
  return out;
}

export type RosterRow = Member & {
  live: Row<"live_status"> | null;
  segments: Segment[];
  work: number;
  logged: number;
  firstIn: number | null;
  late: number;
  schedule: Schedule | null;
  project: string | null;
  device: { name: string; last: string | null } | null;
};

export type CompanyToday = {
  tz: string;
  today: string;
  now: number;
  windowStart: number;
  windowEnd: number;
  /** Everyone active, admins included (for names). The roster has only the people who clock in. */
  members: Member[];
  roster: RosterRow[];
  counts: Record<string, number>;
  coverage: { label: string; clockedIn: number | null; scheduled: number }[];
  departments: { name: string; working: number; total: number }[];
  projects: { id: string | null; name: string; color: string; seconds: number }[];
  totals: { work: number; logged: number; onShift: number; arrived: number; onTime: number; scheduled: number };
  apps: { name: string; seconds: number }[];
};

export async function loadCompanyToday(sb: DreamPulseClient, company: MembershipContext): Promise<CompanyToday> {
  const tz = company.timezone;
  const C = company.company_id;
  const now = Date.now();
  const today = localDate(now, tz);
  const { start, end } = dayBounds(today, tz);

  const [members, liveRes, entriesRes, allSchedules, projectsRes, devicesRes, appsRes] = await Promise.all([
    loadMembers(sb, C),
    sb.from("live_status").select("*").eq("company_id", C),
    sb
      .from("time_entries")
      .select("user_id, kind, project_id, started_at, ended_at")
      .eq("company_id", C)
      .lt("started_at", end.toISOString())
      .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
      .order("started_at"),
    loadSchedules(sb, company, today),
    sb.from("projects").select("id, name, color").eq("company_id", C),
    sb.from("devices").select("user_id, name, last_heartbeat_at, status").eq("company_id", C).neq("status", "revoked"),
    sb.from("app_usage").select("user_id, app_name, seconds").eq("company_id", C).eq("day", today),
  ]);

  const tracked = members.filter((m) => m.role !== "admin");
  const isTracked = new Set(tracked.map((m) => m.user_id));
  const schedules = new Map([...allSchedules].filter(([id]) => isTracked.has(id)));
  const live = new Map((liveRes.data ?? []).map((l) => [l.user_id, l]));
  const projects = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));
  const devices = new Map((devicesRes.data ?? []).map((d) => [d.user_id, d]));
  const entriesByUser = new Map<string, NonNullable<typeof entriesRes.data>>();
  const entries = (entriesRes.data ?? []).filter((e) => isTracked.has(e.user_id));
  for (const e of entries) {
    const list = entriesByUser.get(e.user_id) ?? [];
    list.push(e);
    entriesByUser.set(e.user_id, list);
  }

  // Window: earliest shift start (or first entry) to latest shift end, padded.
  const starts = [...schedules.values()].map((s) => s.startAt);
  const ends = [...schedules.values()].map((s) => s.endAt);
  const firstEntry = entries[0];
  const windowStart = Math.min(starts.length ? Math.min(...starts) : start.getTime() + 8 * 3600_000, firstEntry ? Math.max(start.getTime(), Date.parse(firstEntry.started_at)) : Infinity) - 30 * 60_000;
  const windowEnd = Math.max(ends.length ? Math.max(...ends) : start.getTime() + 18 * 3600_000, now + 30 * 60_000);

  const projectSeconds = new Map<string | null, number>();
  const totals = { work: 0, logged: 0, onShift: 0, arrived: 0, onTime: 0, scheduled: schedules.size };
  const roster: RosterRow[] = tracked.map((m) => {
    const es = entriesByUser.get(m.user_id) ?? [];
    let work = 0;
    let logged = 0;
    for (const e of es) {
      if (e.kind !== "work") continue;
      const s = secondsOf(e, start.getTime(), end.getTime(), now);
      work += s;
      if (e.project_id) logged += s;
      projectSeconds.set(e.project_id, (projectSeconds.get(e.project_id) ?? 0) + s);
    }
    totals.work += work;
    totals.logged += logged;
    const schedule = schedules.get(m.user_id) ?? null;
    const firstIn = es.length ? Math.max(Date.parse(es[0]!.started_at), start.getTime()) : null;
    const late = firstIn && schedule ? Math.max(0, Math.round((firstIn - schedule.startAt) / 60_000) - 5) : 0;
    if (firstIn && schedule) {
      totals.arrived++;
      if (late === 0) totals.onTime++;
    }
    const l = live.get(m.user_id) ?? null;
    if (l && ["working", "on_break", "auto_break", "idle"].includes(l.status)) totals.onShift++;
    const d = devices.get(m.user_id);
    return {
      ...m,
      live: l,
      segments: buildSegments(es.map(toEntry), windowStart, windowEnd, now),
      work,
      logged,
      firstIn,
      late,
      schedule,
      project: l?.project_id ? (projects.get(l.project_id)?.name ?? null) : null,
      device: d ? { name: d.name, last: d.last_heartbeat_at } : null,
    };
  });

  const counts: Record<string, number> = { working: 0, on_break: 0, auto_break: 0, idle: 0, not_started: 0, on_leave: 0, offline: 0 };
  for (const r of roster) {
    const s = r.live?.status ?? "not_started";
    const k = s === "offline" && !r.firstIn && r.schedule ? "not_started" : s;
    counts[k] = (counts[k] ?? 0) + 1;
  }

  // Coverage in 30-minute slots: clocked in (work or break) vs scheduled.
  const coverage: CompanyToday["coverage"] = [];
  for (let t = Math.ceil(windowStart / 1_800_000) * 1_800_000; t <= windowEnd; t += 1_800_000) {
    let scheduled = 0;
    for (const s of schedules.values()) if (s.startAt <= t && s.endAt > t) scheduled++;
    let inCount = 0;
    if (t <= now) {
      for (const es of entriesByUser.values())
        if (es.some((e) => Date.parse(e.started_at) <= t && (!e.ended_at || Date.parse(e.ended_at) > t) && e.kind !== "idle")) inCount++;
    }
    coverage.push({ label: new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t), clockedIn: t <= now ? inCount : null, scheduled });
  }

  const deptMap = new Map<string, { working: number; total: number }>();
  for (const r of roster) {
    const key = r.department ?? "No department";
    const d = deptMap.get(key) ?? { working: 0, total: 0 };
    d.total++;
    if (r.live?.status === "working") d.working++;
    deptMap.set(key, d);
  }

  const appTotals = new Map<string, number>();
  for (const a of (appsRes.data ?? []).filter((x) => isTracked.has(x.user_id))) appTotals.set(a.app_name, (appTotals.get(a.app_name) ?? 0) + a.seconds);

  return {
    tz,
    today,
    now,
    windowStart,
    windowEnd,
    members,
    roster,
    counts,
    coverage,
    departments: [...deptMap.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total),
    projects: [...projectSeconds.entries()]
      .map(([id, seconds]) => ({ id, seconds, name: id ? (projects.get(id)?.name ?? "Unknown") : "Unassigned", color: id ? (projects.get(id)?.color ?? "#a1a1aa") : "#FAAC36" }))
      .sort((a, b) => (a.id === null ? 1 : b.id === null ? -1 : b.seconds - a.seconds)),
    totals,
    apps: [...appTotals.entries()].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds).slice(0, 6),
  };
}

export const LIVE_TONE: Record<string, "online" | "break" | "away" | "offline"> = {
  working: "online",
  on_break: "break",
  auto_break: "away",
  idle: "away",
  on_leave: "away",
  not_started: "offline",
  offline: "offline",
};
