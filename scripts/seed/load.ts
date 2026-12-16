import { randomUUID } from "node:crypto";
import { addDays, hhmm, localDate, localParts, parseHHMM, zonedTime } from "@dreampulse/core";
import { CAPTURES_BUCKET, capturePath, type DreamPulseClient, type Insert } from "@dreampulse/db";
import {
  APPS,
  DEMO_DOMAIN,
  DEPARTMENTS,
  FIRST,
  LAST,
  NAMED,
  PROJECTS,
  SHIFTS,
  SITES,
  TENANTS,
  TIMEZONE_CANDIDATES,
  type Person,
  type ProjectKey,
  type ShiftKey,
} from "./data";
import { makePlaceholder } from "./images";
import { Rng } from "./random";
import { inChunks, must, pool } from "../lib/supabase";
import { log } from "../lib/log";

export type LoadOptions = {
  label?: string;
  timezone?: string;
  password: string;
  captures: "none" | "light" | "full";
  createdBy?: string | null;
};

export type LoadResult = { batchId: string; timezone: string; counts: Record<string, number>; logins: { role: string; email: string }[] };

type Seg = { kind: "work" | "break" | "auto_break" | "idle"; start: Date; end: Date | null; project: ProjectKey | null };

/** Picks the zone whose local time is closest to 14:00 on a weekday, so the demo opens mid-shift. */
export function pickDemoTimezone(now = new Date()): string {
  let best = "Europe/Berlin";
  let bestScore = Infinity;
  for (const tz of TIMEZONE_CANDIDATES) {
    const p = localParts(now, tz);
    const minutes = p.hour * 60 + p.minute;
    const weekend = p.weekday === 0 || p.weekday === 6;
    const score = Math.abs(minutes - 14 * 60) + (weekend ? 600 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = tz;
    }
  }
  return best;
}

export async function loadSeed(db: DreamPulseClient, opts: LoadOptions): Promise<LoadResult> {
  const rng = new Rng(20261205);
  const now = new Date();
  const tz = opts.timezone ?? pickDemoTimezone(now);
  const today = localDate(now, tz);
  const counts: Record<string, number> = {};
  const count = (k: string, n: number) => (counts[k] = (counts[k] ?? 0) + n);
  const storagePaths: string[] = [];

  const batch = must(
    await db
      .from("seed_batches")
      .insert({ label: opts.label ?? `Demo data · ${today}`, status: "loading", created_by: opts.createdBy ?? null }, { defaultToNull: false })
      .select()
      .single(),
    "create seed batch",
  );
  const B = batch.id;
  log.step(`Batch ${B} · timezone ${tz} · local time ${hhmm(now, tz)}`);

  // ------------------------------------------------------------------ users
  type U = { id: string; name: string; email: string };
  const createUser = async (name: string, email: string): Promise<U> => {
    const res = await db.auth.admin.createUser({
      email,
      password: opts.password,
      email_confirm: true,
      app_metadata: { is_seed: true, seed_batch_id: B },
      user_metadata: { full_name: name },
    });
    if (res.error || !res.data.user) throw new Error(`create user ${email}: ${res.error?.message}`);
    return { id: res.data.user.id, name, email };
  };

  // Dream Stays people: the named cast plus generated colleagues up to 47.
  const people: Person[] = [...NAMED];
  const shiftCycle: ShiftKey[] = ["day", "day", "mid", "early", "res", "dayplus", "late"];
  const projectSets: ProjectKey[][] = [["GM"], ["GM", "CO"], ["CO"], ["CM"], ["PO"], ["MP"], ["OR", "GM"], ["CM", "PO"]];
  const usedNames = new Set(people.map((p) => p.name));
  let gi = 0;
  while (people.length < 47) {
    const name = `${FIRST[(gi * 7) % FIRST.length]} ${LAST[(gi * 11 + 3) % LAST.length]}`;
    gi++;
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    const dept = DEPARTMENTS[gi % DEPARTMENTS.length]!;
    const states: Person["today"][] = ["working", "working", "working", "working", "on_break", "not_started", "working", "on_break", "working"];
    people.push({
      name,
      username: name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, "."),
      dept,
      role: "employee",
      title: dept,
      shift: shiftCycle[gi % shiftCycle.length]!,
      projects: projectSets[gi % projectSets.length]!,
      os: (["macos", "windows", "windows", "linux"] as const)[gi % 4]!,
      device: (["MacBook Air 13", "ThinkPad T14", "Dell Latitude 5440", "XPS 13"] as const)[gi % 4]!,
      today: gi === 9 ? "on_leave" : states[gi % states.length],
    });
  }
  // Scripted exceptions: Carlos has an open session from two days ago (missing clock-out).
  const carlos = people.find((p) => p.username === "carlos.vega")!;
  carlos.today = "offline";

  log.step(`Creating ${people.length + 1} Dream Stays and platform accounts`);
  const reza = await createUser("Reza Malik", `reza.malik@${DEMO_DOMAIN}`);
  const dsUsers = await pool(people, 8, (p) => createUser(p.name, `${p.username}@${DEMO_DOMAIN}`));
  count("auth_users", dsUsers.length + 1);

  const otherUsers: { tenant: (typeof TENANTS)[number]; users: (U & { username: string })[] }[] = [];
  for (const t of TENANTS) {
    const list: (U & { username: string })[] = [];
    const specs = Array.from({ length: t.members }, (_, i) => {
      const name = i === 0 ? t.owner : `${FIRST[(i * 13 + t.slug.length) % FIRST.length]} ${LAST[(i * 17 + t.name.length) % LAST.length]}`;
      const username = i === 0 ? t.owner.toLowerCase().replace(/[^a-z]+/g, ".") : `member${String(i).padStart(3, "0")}`;
      return { name, username };
    });
    const created = await pool(specs, 12, (s) => createUser(s.name, `${s.username}@${t.slug}.example`));
    created.forEach((u, i) => list.push({ ...u, username: specs[i]!.username }));
    otherUsers.push({ tenant: t, users: list });
    count("auth_users", created.length);
  }
  log.ok(`Created ${counts.auth_users} accounts`);

  // Demo accounts are already onboarded (phone on file), so demos land straight on the dashboards.
  const onboardedAt = new Date().toISOString();
  const phone = (i: number) => `+1415555${String(1000 + i).slice(-4)}`;
  const allProfiles: Insert<"profiles">[] = [
    { id: reza.id, full_name: reza.name, email: reza.email, seed_batch_id: B, onboarded_at: onboardedAt, phone: phone(0) },
    ...dsUsers.map((u, i) => ({ id: u.id, full_name: u.name, email: u.email, username: people[i]!.username, seed_batch_id: B, onboarded_at: onboardedAt, phone: phone(i + 1) })),
    ...otherUsers.flatMap(({ users }) => users.map((u) => ({ id: u.id, full_name: u.name, email: u.email, username: u.username, seed_batch_id: B, onboarded_at: onboardedAt }))),
  ];
  await inChunks(allProfiles, 500, async (chunk) => {
    must(await db.from("profiles").insert(chunk, { defaultToNull: false }), "profiles");
  });
  count("profiles", allProfiles.length);
  must(await db.from("platform_admins").insert({ user_id: reza.id, seed_batch_id: B }, { defaultToNull: false }), "platform admin");

  // ------------------------------------------------------------------ Dream Stays
  const ds = must(
    await db
      .from("companies")
      .insert({
        slug: "dream-stays",
        name: "Dream Stays",
        timezone: tz,
        region: "eu-central",
        plan_id: "pro",
        feature_overrides: { payroll: true },
        seat_limit: 60,
        status: "active",
        require_mfa: false,
        created_at: new Date(now.getTime() - 380 * 86_400_000).toISOString(),
        seed_batch_id: B,
      }, { defaultToNull: false })
      .select()
      .single(),
    "company",
  );
  const C = ds.id;
  const depts = must(
    await db.from("departments").insert(DEPARTMENTS.map((name) => ({ company_id: C, name, seed_batch_id: B })), { defaultToNull: false }).select(),
    "departments",
  );
  const deptId = (n: string) => depts.find((d) => d.name === n)!.id;

  const userOf = (username: string) => dsUsers[people.findIndex((p) => p.username === username)]!;
  const memberships: Insert<"memberships">[] = people.map((p, i) => ({
    company_id: C,
    user_id: dsUsers[i]!.id,
    role: p.role,
    is_owner: !!p.owner,
    title: p.title,
    username: p.username,
    department_id: deptId(p.dept),
    status: "active",
    joined_at: new Date(now.getTime() - (360 - i * 6) * 86_400_000).toISOString(),
    monitoring_consent_at: p.role === "employee" ? new Date(now.getTime() - (360 - i * 6) * 86_400_000 + 3_600_000).toISOString() : null,
    seed_batch_id: B,
  }));
  must(await db.from("memberships").insert(memberships, { defaultToNull: false }), "memberships");
  count("memberships", memberships.length);

  // Teams
  const teamDefs: { name: string; lead: string; desc: string; filter: (p: Person) => boolean }[] = [
    { name: "Guest experience", lead: "idris.bello", desc: "Guest messaging and check-in support", filter: (p) => p.dept === "Guest support" || p.dept === "Front desk" },
    { name: "Housekeeping crew", lead: "noor.hadid", desc: "Turnovers and property readiness", filter: (p) => p.dept === "Housekeeping" },
    { name: "Weekend cover", lead: "aisha.khan", desc: "Saturday coverage across teams", filter: (p) => ["daniel.reyes", "aisha.khan", "sofia.marin", "meilin.chen", "idris.bello"].includes(p.username) || people.indexOf(p) % 7 === 3 },
    { name: "Reservations desk", lead: "lena.fischer", desc: "Channel manager and bookings", filter: (p) => p.dept === "Reservations" },
    { name: "Maintenance on-call", lead: "grace.liu", desc: "Repairs and planned maintenance", filter: (p) => p.dept === "Maintenance" },
    { name: "Front desk team", lead: "marcus.hale", desc: "Arrivals and departures", filter: (p) => p.dept === "Front desk" },
  ];
  const teams = must(
    await db
      .from("teams")
      .insert(teamDefs.map((t) => ({ company_id: C, name: t.name, description: t.desc, lead_user_id: userOf(t.lead).id, seed_batch_id: B })), { defaultToNull: false })
      .select(),
    "teams",
  );
  const teamId = (n: string) => teams.find((t) => t.name === n)!.id;
  const teamMembers: Insert<"team_members">[] = [];
  for (const t of teamDefs) {
    people.forEach((p, i) => {
      if (t.filter(p) || p.username === t.lead) teamMembers.push({ team_id: teamId(t.name), user_id: dsUsers[i]!.id, company_id: C, seed_batch_id: B });
    });
  }
  must(await db.from("team_members").insert(teamMembers, { defaultToNull: false }), "team members");
  const weekendCover = new Set(teamMembers.filter((m) => m.team_id === teamId("Weekend cover")).map((m) => m.user_id));

  // Shifts
  const shiftRows = must(
    await db
      .from("shifts")
      .insert([
        ...Object.entries(SHIFTS).map(([, s]) => ({
          company_id: C, name: s.name, starts_at: s.start, ends_at: s.end, break_minutes: s.breakMin, weekdays: [1, 2, 3, 4, 5], seed_batch_id: B,
        })),
        { company_id: C, name: "Weekend cover", starts_at: "10:00", ends_at: "16:00", break_minutes: 30, weekdays: [6], seed_batch_id: B },
      ], { defaultToNull: false })
      .select(),
    "shifts",
  );
  const shiftId = (key: ShiftKey) => shiftRows.find((s) => s.name === SHIFTS[key].name)!.id;
  const weekendShift = shiftRows.find((s) => s.name === "Weekend cover")!.id;
  const firstDay = addDays(today, -28);
  must(
    await db.from("shift_assignments").insert([
      ...people.map((p, i) => ({ company_id: C, user_id: dsUsers[i]!.id, shift_id: shiftId(p.shift), effective_from: addDays(firstDay, -60), seed_batch_id: B })),
      ...[...weekendCover].map((uid) => ({ company_id: C, user_id: uid, shift_id: weekendShift, effective_from: addDays(firstDay, -60), seed_batch_id: B })),
    ], { defaultToNull: false }),
    "shift assignments",
  );

  // Projects
  const projRows = must(
    await db
      .from("projects")
      .insert(
        (Object.entries(PROJECTS) as [ProjectKey, (typeof PROJECTS)[ProjectKey]][]).map(([code, p]) => ({
          company_id: C, code, name: p.name, color: p.color, owner_user_id: userOf(people.find((x) => x.name === p.owner)!.username).id,
          team_id: teamId(p.team), budget_hours: p.budget, due_on: addDays(today, 30), billable: code === "OR" || code === "PO",
          status: p.status, seed_batch_id: B,
        }))
      , { defaultToNull: false })
      .select(),
    "projects",
  );
  const projectId = (k: ProjectKey) => projRows.find((p) => p.code === k)!.id;
  const assignments: Insert<"project_assignments">[] = [];
  people.forEach((p, i) => p.projects.forEach((k) => assignments.push({ company_id: C, project_id: projectId(k), user_id: dsUsers[i]!.id, seed_batch_id: B })));
  must(await db.from("project_assignments").insert(assignments, { defaultToNull: false }), "project assignments");

  // Leave types, holidays, balances
  const year = Number(today.slice(0, 4));
  const leaveTypes = must(
    await db
      .from("leave_types")
      .insert([
        { company_id: C, name: "Annual leave", color: "#FA6436", paid: true, annual_days: 22, notice_days: 7, carry_over_days: 5, seed_batch_id: B },
        { company_id: C, name: "Sick leave", color: "#E8527A", paid: true, annual_days: 10, notice_days: 0, seed_batch_id: B },
        { company_id: C, name: "Personal", color: "#FAAC36", paid: true, annual_days: 3, notice_days: 2, seed_batch_id: B },
        { company_id: C, name: "Unpaid leave", color: "#9D9894", paid: false, annual_days: 0, notice_days: 14, seed_batch_id: B },
      ], { defaultToNull: false })
      .select(),
    "leave types",
  );
  const lt = (n: string) => leaveTypes.find((t) => t.name === n)!.id;
  must(
    await db.from("holidays").insert([
      { company_id: C, on_date: `${year}-12-25`, name: "Christmas Day", seed_batch_id: B },
      { company_id: C, on_date: `${year}-12-26`, name: "Boxing Day", seed_batch_id: B },
      { company_id: C, on_date: `${year + 1}-01-01`, name: "New Year's Day", seed_batch_id: B },
    ], { defaultToNull: false }),
    "holidays",
  );

  // Leave requests: approved (affects attendance) and pending (approval queue).
  const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
  const nextWeekday = (d: string) => {
    let x = d;
    while ([0, 6].includes(weekday(x))) x = addDays(x, 1);
    return x;
  };
  const tomasStart = today;
  const tomasEnd = addDays(today, 3);
  const leaveRows: Insert<"leave_requests">[] = [
    { company_id: C, user_id: userOf("tomas.barros").id, leave_type_id: lt("Annual leave"), starts_on: tomasStart, ends_on: tomasEnd, days: 4, reason: "Family visit", status: "approved", reviewer_id: userOf("aisha.khan").id, reviewed_at: new Date(now.getTime() - 9 * 86_400_000).toISOString(), seed_batch_id: B },
    { company_id: C, user_id: userOf("meilin.chen").id, leave_type_id: lt("Annual leave"), starts_on: addDays(today, -12), ends_on: addDays(today, -11), days: 2, reason: "Moving house", status: "approved", reviewer_id: userOf("aisha.khan").id, reviewed_at: new Date(now.getTime() - 20 * 86_400_000).toISOString(), seed_batch_id: B },
    { company_id: C, user_id: userOf("daniel.reyes").id, leave_type_id: lt("Annual leave"), starts_on: nextWeekday(addDays(today, 7)), ends_on: addDays(nextWeekday(addDays(today, 7)), 2), days: 3, reason: "Short trip", status: "pending", seed_batch_id: B },
    { company_id: C, user_id: userOf("sofia.marin").id, leave_type_id: lt("Annual leave"), starts_on: nextWeekday(addDays(today, 14)), ends_on: addDays(nextWeekday(addDays(today, 14)), 4), days: 5, reason: "Holiday", status: "pending", seed_batch_id: B },
    { company_id: C, user_id: userOf("noor.hadid").id, leave_type_id: lt("Annual leave"), starts_on: nextWeekday(addDays(today, 21)), ends_on: addDays(nextWeekday(addDays(today, 21)), 3), days: 4, reason: "End of year break", status: "pending", seed_batch_id: B },
    { company_id: C, user_id: userOf("idris.bello").id, leave_type_id: lt("Sick leave"), starts_on: addDays(today, 1), ends_on: addDays(today, 1), half_day: true, days: 0.5, reason: "Doctor appointment", status: "pending", seed_batch_id: B },
  ];
  const generatedLeave = people.findIndex((p) => p.today === "on_leave" && p.username !== "tomas.barros");
  if (generatedLeave >= 0) {
    leaveRows.push({ company_id: C, user_id: dsUsers[generatedLeave]!.id, leave_type_id: lt("Personal"), starts_on: today, ends_on: today, days: 1, reason: "Personal day", status: "approved", reviewer_id: userOf("aisha.khan").id, reviewed_at: new Date(now.getTime() - 3 * 86_400_000).toISOString(), seed_batch_id: B });
  }
  must(await db.from("leave_requests").insert(leaveRows, { defaultToNull: false }), "leave requests");
  const balances: Insert<"leave_balances">[] = [];
  people.forEach((p, i) => {
    balances.push(
      { company_id: C, user_id: dsUsers[i]!.id, leave_type_id: lt("Annual leave"), year, entitled_days: 22, used_days: p.username === "daniel.reyes" ? 8 : rng.int(2, 14), seed_batch_id: B },
      { company_id: C, user_id: dsUsers[i]!.id, leave_type_id: lt("Sick leave"), year, entitled_days: 10, used_days: p.username === "daniel.reyes" ? 2 : rng.int(0, 4), seed_batch_id: B },
      { company_id: C, user_id: dsUsers[i]!.id, leave_type_id: lt("Personal"), year, entitled_days: 3, used_days: p.username === "daniel.reyes" ? 1 : rng.int(0, 2), seed_batch_id: B },
    );
  });
  must(await db.from("leave_balances").insert(balances, { defaultToNull: false }), "leave balances");

  // Policies v1..v3 (v3 active).
  const policies = must(
    await db
      .from("capture_policies")
      .insert([
        { company_id: C, version: 1, status: "retired", screenshots_enabled: false, capture_interval_minutes: 10, created_at: new Date(now.getTime() - 190 * 86_400_000).toISOString(), approved_by: reza.id, approved_at: new Date(now.getTime() - 189 * 86_400_000).toISOString(), activated_at: new Date(now.getTime() - 189 * 86_400_000).toISOString(), seed_batch_id: B },
        { company_id: C, version: 2, status: "retired", screenshots_enabled: true, capture_interval_minutes: 10, created_at: new Date(now.getTime() - 92 * 86_400_000).toISOString(), approved_by: reza.id, approved_at: new Date(now.getTime() - 91 * 86_400_000).toISOString(), activated_at: new Date(now.getTime() - 91 * 86_400_000).toISOString(), seed_batch_id: B },
        { company_id: C, version: 3, status: "active", screenshots_enabled: true, capture_interval_minutes: 5, retention_days: 7, created_at: new Date(now.getTime() - 13 * 86_400_000).toISOString(), approved_by: reza.id, approved_at: new Date(now.getTime() - 12 * 86_400_000).toISOString(), activated_at: new Date(now.getTime() - 12 * 86_400_000).toISOString(), seed_batch_id: B },
      ], { defaultToNull: false })
      .select(),
    "policies",
  );
  const v3 = policies.find((p) => p.version === 3)!;

  // Pay: settings and a rate for every employee (a few on monthly salaries).
  must(await db.from("payroll_settings").upsert({ company_id: C, currency: "USD", pay_frequency: "monthly", overtime_weekly_hours: 40, overtime_multiplier: 1.5, leave_hours_per_day: 8 }), "payroll settings");
  must(
    await db.from("pay_rates").insert(
      people.flatMap((p, i) => (p.role === "admin" ? [] : [{ company_id: C, user_id: dsUsers[i]!.id, pay_type: i % 7 === 3 ? "monthly" : "hourly", amount: i % 7 === 3 ? 3200 + (i % 5) * 150 : 14 + (i % 9) * 1.5, effective_from: new Date(now.getTime() - 200 * 86_400_000).toISOString().slice(0, 10), created_by: reza.id }])),
    ),
    "pay rates",
  );

  // Devices
  const deviceRows = must(
    await db
      .from("devices")
      .insert(
        people.map((p, i) => {
          const pending = p.username === "sofia.marin";
          const stale = p.username === "lucas.meyer";
          const offline = p.today === "not_started" || p.today === "on_leave" || p.today === "offline";
          const hb = offline ? now.getTime() - rng.int(10, 40) * 3_600_000 : stale ? now.getTime() - 3 * 60_000 : now.getTime() - rng.int(4, 50) * 1000;
          return {
            company_id: C, user_id: dsUsers[i]!.id, name: p.device, os: p.os,
            os_version: { macos: "15.2", windows: "11", linux: "Ubuntu 24.04" }[p.os],
            app_version: stale ? "1.0.4" : "1.0.5", ownership: pending ? "personal" : "company",
            status: pending ? "pending" : "active", fingerprint: `seed-${dsUsers[i]!.id}`,
            enrolled_at: new Date(now.getTime() - (300 - i * 5) * 86_400_000).toISOString(),
            approved_at: pending ? null : new Date(now.getTime() - (299 - i * 5) * 86_400_000).toISOString(),
            last_heartbeat_at: pending ? null : new Date(hb).toISOString(), seed_batch_id: B,
          };
        })
      , { defaultToNull: false })
      .select(),
    "devices",
  );
  const deviceOf = (uid: string) => deviceRows.find((d) => d.user_id === uid)!;
  count("devices", deviceRows.length);

  // ------------------------------------------------------------------ time
  log.step("Generating four weeks of attendance");
  const entries: Insert<"time_entries">[] = [];
  const breaks: Insert<"breaks">[] = [];
  const todaySegs = new Map<string, Seg[]>();
  const leaveDays = new Map<string, Set<string>>();
  for (const l of leaveRows.filter((l) => l.status === "approved")) {
    const set = leaveDays.get(l.user_id) ?? new Set<string>();
    for (let d = l.starts_on; d <= l.ends_on; d = addDays(d, 1)) set.add(d);
    leaveDays.set(l.user_id, set);
  }

  const buildDay = (p: Person, uid: string, day: string, isToday: boolean): Seg[] => {
    const s = SHIFTS[p.shift];
    const isSat = weekday(day) === 6;
    if (weekday(day) === 0) return [];
    if (isSat && !weekendCover.has(uid)) return [];
    const startMin = isSat ? 600 : parseHHMM(s.start);
    const endMin = isSat ? 960 : parseHHMM(s.end) + (parseHHMM(s.end) < parseHHMM(s.start) ? 1440 : 0);
    let late = rng.chance(0.07) ? rng.int(6, 18) : rng.int(-6, 3);
    if (isToday && p.lateBy) late = p.lateBy;
    let t = zonedTime(day, startMin + late, tz).getTime();
    const end = zonedTime(day, endMin + (rng.chance(0.12) ? rng.int(25, 60) : rng.int(-8, 14)), tz).getTime();
    const cutoff = isToday ? now.getTime() : Infinity;
    if (t >= cutoff) return [];
    const segs: Seg[] = [];
    const lunchAt = t + (end - t) * (0.45 + rng.next() * 0.1);
    let lunched = false;
    let autoDone = !rng.chance(0.25);
    let pi = rng.int(0, p.projects.length - 1);
    while (t < end && t < cutoff) {
      let kind: Seg["kind"] = "work";
      let len: number;
      let project: ProjectKey | null = null;
      if (!lunched && t >= lunchAt) {
        kind = "break";
        len = rng.int(20, 45) * 60_000;
        lunched = true;
      } else if (!autoDone && t > lunchAt + 3_600_000) {
        kind = "auto_break";
        len = rng.int(10, 18) * 60_000;
        autoDone = true;
      } else if (rng.chance(0.05)) {
        kind = "idle";
        len = rng.int(4, 12) * 60_000;
      } else {
        len = rng.int(35, 110) * 60_000;
        project = rng.chance(0.08) ? null : p.projects[pi++ % p.projects.length]!;
      }
      const segEnd = Math.min(t + len, end);
      segs.push({ kind, start: new Date(t), end: new Date(Math.min(segEnd, cutoff)), project });
      t = segEnd;
    }
    if (isToday && segs.length) {
      // Shape the tail to today's scripted live state.
      const last = segs[segs.length - 1]!;
      const state = p.today ?? "working";
      if (state === "working") {
        if (last.kind !== "work") segs.push({ kind: "work", start: last.end!, end: null, project: p.projects[0]! });
        else last.end = null;
      } else if (state === "on_break" || state === "auto_break") {
        const kind = state === "on_break" ? "break" : "auto_break";
        const back = rng.int(6, 14) * 60_000;
        if (last.end!.getTime() - last.start.getTime() > back + 60_000) {
          last.end = new Date(last.end!.getTime() - back);
          segs.push({ kind, start: last.end, end: null, project: null });
        } else {
          last.kind = kind;
          last.project = null;
          last.end = null;
        }
      }
    }
    return segs;
  };

  people.forEach((p, i) => {
    if (p.role === "admin") return; // admins are not tracked
    const uid = dsUsers[i]!.id;
    for (let day = firstDay; day <= today; day = addDays(day, 1)) {
      if (leaveDays.get(uid)?.has(day)) continue;
      const isToday = day === today;
      if (isToday && (p.today === "not_started" || p.today === "on_leave" || p.today === "offline")) continue;
      const segs = buildDay(p, uid, day, isToday);
      // Carlos: leave the session two days ago open (missing clock-out).
      if (p.username === "carlos.vega" && day === addDays(today, -2) && segs.length) {
        segs[segs.length - 1]!.end = null;
      }
      if (isToday) todaySegs.set(uid, segs);
      for (const s of segs) {
        const id = randomUUID();
        entries.push({
          id, company_id: C, user_id: uid, project_id: s.project ? projectId(s.project) : null, device_id: deviceOf(uid).id,
          kind: s.kind, started_at: s.start.toISOString(), ended_at: s.end ? s.end.toISOString() : null, source: "desktop", seed_batch_id: B,
        });
        if (s.kind === "break" || s.kind === "auto_break") {
          breaks.push({ company_id: C, user_id: uid, time_entry_id: id, kind: s.kind === "break" ? "manual" : "auto", started_at: s.start.toISOString(), ended_at: s.end ? s.end.toISOString() : null, seed_batch_id: B });
        }
      }
    }
  });
  // One open entry per user: close any extra open entries except the latest (Carlos keeps his old one).
  const openByUser = new Map<string, number>();
  entries.forEach((e, idx) => {
    if (e.ended_at === null) {
      const prev = openByUser.get(e.user_id);
      if (prev !== undefined) entries[prev]!.ended_at = entries[idx]!.started_at;
      openByUser.set(e.user_id, idx);
    }
  });
  await inChunks(entries, 400, async (chunk) => {
    must(await db.from("time_entries").insert(chunk, { defaultToNull: false }), "time entries");
  });
  await inChunks(breaks, 500, async (chunk) => {
    must(await db.from("breaks").insert(chunk, { defaultToNull: false }), "breaks");
  });
  must(await db.rpc("recompute_company_range", { p_company: C, p_from: firstDay, p_to: today }), "attendance rollup");
  count("time_entries", entries.length);
  count("breaks", breaks.length);
  log.ok(`${entries.length} time entries, ${breaks.length} breaks`);

  // Live status
  const live: Insert<"live_status">[] = people.flatMap((p, i) => {
    if (p.role === "admin") return [];
    const uid = dsUsers[i]!.id;
    const segs = todaySegs.get(uid) ?? [];
    const last = segs[segs.length - 1];
    const status =
      p.today === "on_leave" ? "on_leave" : p.today === "not_started" ? "not_started" : p.today === "offline" ? "offline"
      : last?.kind === "work" ? "working" : last?.kind === "break" ? "on_break" : last?.kind === "auto_break" ? "auto_break" : "offline";
    return {
      company_id: C, user_id: uid, status, project_id: last?.project ? projectId(last.project) : null, device_id: deviceOf(uid).id,
      since: (last?.start ?? now).toISOString(), last_heartbeat_at: deviceOf(uid).last_heartbeat_at, seed_batch_id: B,
    };
  });
  must(await db.from("live_status").insert(live, { defaultToNull: false }), "live status");

  // Meetings: one soon, two later, one over, one cancelled
  const guests = (...names: string[]) => names.map((n) => userOf(n).id);
  const halfHour = (ms: number) => Math.ceil(ms / 1_800_000) * 1_800_000;
  const soon = halfHour(now.getTime() + 20 * 60_000);
  const everyone = dsUsers.filter((_, i) => people[i]!.role !== "admin").map((u) => u.id);
  const meetings: { title: string; agenda: string; at: number; minutes: number; cancelled?: boolean; people: string[]; done?: boolean }[] = [
    { title: "Shift handover", agenda: "Open guest cases and late check-ins.", at: soon, minutes: 30, people: guests("daniel.reyes", "sofia.marin", "meilin.chen") },
    { title: "Weekly team sync", agenda: "Numbers from last week, plans for this one, questions.", at: soon + 24 * 3_600_000, minutes: 45, people: everyone },
    { title: "Owner report review", agenda: "", at: soon + 3 * 24 * 3_600_000, minutes: 60, people: guests("daniel.reyes", "idris.bello") },
    { title: "Booking channel training", agenda: "", at: soon - 2 * 24 * 3_600_000, minutes: 60, people: guests("daniel.reyes", "meilin.chen", "carlos.vega"), done: true },
    { title: "Supplier call", agenda: "", at: soon + 2 * 24 * 3_600_000, minutes: 30, cancelled: true, people: guests("idris.bello") },
  ];
  const savedMeetings = must(
    await db.from("meetings").insert(meetings.map((m) => ({
      company_id: C, title: m.title, agenda: m.agenda, starts_at: new Date(m.at).toISOString(), ends_at: new Date(m.at + m.minutes * 60_000).toISOString(),
      join_url: "https://meet.google.com/abc-defg-hij", status: m.cancelled ? "cancelled" : "scheduled", created_by: userOf("aisha.khan").id,
    }))).select("id, title"),
    "meetings",
  );
  must(
    await db.from("meeting_attendees").insert(meetings.flatMap((m) => m.people.map((u, i) => ({
      meeting_id: savedMeetings.find((x) => x.title === m.title)!.id, company_id: C, user_id: u,
      seen_at: m.done || i % 3 === 1 ? now.toISOString() : null, joined_at: m.done && i < 2 ? new Date(m.at).toISOString() : null,
    })))),
    "meeting attendees",
  );
  count("meetings", meetings.length);

  // Corrections, swaps
  const carlosOpen = entries.find((e) => e.user_id === userOf("carlos.vega").id && e.ended_at === null);
  const corr: Insert<"time_corrections">[] = [
    { company_id: C, user_id: userOf("carlos.vega").id, work_date: addDays(today, -2), kind: "missing_clock_out", ended_at: zonedTime(addDays(today, -2), 17 * 60 + 40, tz).toISOString(), time_entry_id: carlosOpen?.id ?? null, reason: "Laptop died before I could clock out. I left at 17:40.", seed_batch_id: B },
    { company_id: C, user_id: userOf("priya.nair").id, work_date: addDays(today, -1), kind: "add_time", started_at: zonedTime(addDays(today, -1), 18 * 60, tz).toISOString(), ended_at: zonedTime(addDays(today, -1), 18 * 60 + 45, tz).toISOString(), project_id: projectId("OR"), reason: "+45 min on Owner reporting after the owner call ran late", seed_batch_id: B },
    { company_id: C, user_id: userOf("amara.okafor").id, work_date: addDays(today, -3), kind: "add_time", started_at: zonedTime(addDays(today, -3), 7 * 60 + 15, tz).toISOString(), ended_at: zonedTime(addDays(today, -3), 8 * 60 + 30, tz).toISOString(), project_id: projectId("CO"), reason: "Early arrivals desk, forgot to clock in", seed_batch_id: B },
    { company_id: C, user_id: userOf("sofia.marin").id, work_date: addDays(today, -4), kind: "overtime", minutes: 48, reason: "Overbooking fix with two channels", seed_batch_id: B },
    { company_id: C, user_id: userOf("daniel.reyes").id, work_date: addDays(today, -8), kind: "change_project", time_entry_id: entries.find((e) => e.user_id === userOf("daniel.reyes").id && e.project_id === null && e.kind === "work")?.id ?? null, project_id: projectId("GM"), reason: "This block was guest messages", status: "approved", reviewer_id: userOf("aisha.khan").id, reviewed_at: new Date(now.getTime() - 7 * 86_400_000).toISOString(), seed_batch_id: B },
  ];
  must(await db.from("time_corrections").insert(corr.filter((c) => c.kind !== "change_project" || c.time_entry_id), { defaultToNull: false }), "corrections");
  must(
    await db.from("shift_swaps").insert({
      company_id: C, user_id: userOf("lucas.meyer").id, counterpart_user_id: userOf("hana.sato").id, shift_date: nextWeekday(addDays(today, 5)),
      note: "Swap for my dentist appointment", seed_batch_id: B,
    }, { defaultToNull: false }),
    "swap",
  );

  // ------------------------------------------------------------------ captures
  if (opts.captures !== "none") {
    log.step("Generating placeholder captures");
    const variants = await Promise.all(Array.from({ length: 24 }, (_, i) => makePlaceholder(i + 1)));
    const windowMs = (opts.captures === "full" ? 6 : 3) * 3_600_000;
    const caps: Insert<"captures">[] = [];
    const uploads: { path: string; buf: Buffer }[] = [];
    for (const [uid, segs] of todaySegs) {
      const deviceId = deviceOf(uid).id;
      if (deviceOf(uid).status !== "active") continue;
      for (let t = Math.ceil((now.getTime() - windowMs) / 300_000) * 300_000; t <= now.getTime(); t += 300_000) {
        const seg = segs.find((s) => s.start.getTime() <= t && (s.end?.getTime() ?? now.getTime()) >= t);
        if (!seg || seg.kind !== "work") continue;
        const id = randomUUID();
        const at = new Date(t);
        const app = rng.weighted(APPS);
        const skip = rng.chance(0.03);
        const path = skip ? null : capturePath(C, uid, at, id);
        const buf = variants[rng.int(0, variants.length - 1)]!;
        caps.push({
          id, company_id: C, user_id: uid, device_id: deviceId, project_id: seg.project ? projectId(seg.project) : null, policy_id: v3.id,
          captured_at: at.toISOString(), storage_path: path, skipped_reason: skip ? "private_window" : null,
          app_name: skip ? null : app.name, domain: !skip && app.name === "Google Chrome" ? rng.weighted(SITES).domain : null,
          width: skip ? null : 640, height: skip ? null : 400, bytes: skip ? null : buf.length,
          expires_at: new Date(t + 7 * 86_400_000).toISOString(), seed_batch_id: B,
        });
        if (path) uploads.push({ path, buf });
      }
    }
    // Flag one of Mei Lin's captures, as in the design.
    const mei = caps.filter((c) => c.user_id === userOf("meilin.chen").id && c.storage_path);
    const flagged = mei[mei.length - 2] ?? mei[0];
    if (flagged) {
      flagged.flagged = true;
      flagged.flag_reason = "Window looked unrelated to the project";
      flagged.flagged_by = userOf("aisha.khan").id;
      flagged.domain = "extranet.booking.com";
      flagged.app_name = "Google Chrome";
    }
    let done = 0;
    await pool(uploads, 12, async (u) => {
      const res = await db.storage.from(CAPTURES_BUCKET).upload(u.path, u.buf, { contentType: "image/webp", upsert: true });
      if (res.error) throw new Error(`upload ${u.path}: ${res.error.message}`);
      storagePaths.push(u.path);
      if (++done % 200 === 0) log.dim(`  uploaded ${done}/${uploads.length}`);
    });
    must(await db.from("seed_batches").update({ storage_paths: storagePaths }).eq("id", B), "record storage paths");
    await inChunks(caps, 500, async (chunk) => {
      must(await db.from("captures").insert(chunk, { defaultToNull: false }), "captures");
    });
    count("captures", caps.length);
    count("storage_objects", uploads.length);
    log.ok(`${caps.length} captures (${uploads.length} placeholder images)`);

    must(
      await db.from("privacy_requests").insert({
        company_id: C, user_id: userOf("daniel.reyes").id, kind: "capture_delete", capture_id: caps.find((c) => c.user_id === userOf("daniel.reyes").id && c.storage_path)?.id ?? null,
        reason: "Personal banking tab was visible for a moment", seed_batch_id: B,
      }, { defaultToNull: false }),
      "privacy request",
    );
  }

  // ------------------------------------------------------------------ activity (last 7 days)
  log.step("Generating app, website and interaction activity");
  const appAgg = new Map<string, Insert<"app_usage">>();
  const siteAgg = new Map<string, Insert<"site_usage">>();
  const samples: Insert<"activity_samples">[] = [];
  const sevenDaysAgo = zonedTime(addDays(today, -6), 0, tz).getTime();
  for (const e of entries) {
    if (e.kind !== "work") continue;
    const s = new Date(e.started_at).getTime();
    if (s < sevenDaysAgo) continue;
    const end = e.ended_at ? new Date(e.ended_at).getTime() : now.getTime();
    for (let h = Math.floor(s / 3_600_000) * 3_600_000; h < end; h += 3_600_000) {
      const a = Math.max(s, h);
      const b = Math.min(end, h + 3_600_000);
      const secs = Math.round((b - a) / 1000);
      if (secs < 30) continue;
      const lp = localParts(a, tz);
      const day = localDate(a, tz);
      samples.push({ company_id: C, user_id: e.user_id, device_id: e.device_id ?? null, started_at: new Date(a).toISOString(), seconds: Math.min(3600, secs), active_seconds: Math.round(Math.min(3600, secs) * (0.82 + rng.next() * 0.15)), seed_batch_id: B });
      let remaining = secs;
      for (let k = 0; k < 3 && remaining > 0; k++) {
        const app = rng.weighted(APPS);
        const part = k === 2 ? remaining : Math.round(remaining * (0.35 + rng.next() * 0.4));
        remaining -= part;
        const key = `${e.user_id}|${day}|${lp.hour}|${app.name}`;
        const cur = appAgg.get(key) ?? { company_id: C, user_id: e.user_id, day, hour: lp.hour, app_name: app.name, project_id: e.project_id ?? null, seconds: 0, seed_batch_id: B };
        cur.seconds = Math.min(3600, (cur.seconds ?? 0) + part);
        appAgg.set(key, cur);
        if (app.name === "Google Chrome") {
          const site = rng.weighted(SITES);
          const skey = `${e.user_id}|${day}|${lp.hour}|${site.domain}`;
          const sc = siteAgg.get(skey) ?? { company_id: C, user_id: e.user_id, day, hour: lp.hour, domain: site.domain, seconds: 0, seed_batch_id: B };
          sc.seconds = Math.min(3600, (sc.seconds ?? 0) + part);
          siteAgg.set(skey, sc);
        }
      }
    }
  }
  await inChunks([...appAgg.values()], 1000, async (c) => {
    must(await db.from("app_usage").insert(c, { defaultToNull: false }), "app usage");
  });
  await inChunks([...siteAgg.values()], 1000, async (c) => {
    must(await db.from("site_usage").insert(c, { defaultToNull: false }), "site usage");
  });
  await inChunks(samples, 1000, async (c) => {
    must(await db.from("activity_samples").insert(c, { defaultToNull: false }), "activity samples");
  });
  must(
    await db.from("app_rules").insert([
      ...APPS.filter((a) => a.name !== "Unknown utilities").map((a) => ({ company_id: C, kind: "app", pattern: a.name, category: a.category, seed_batch_id: B })),
      ...SITES.slice(0, 6).map((s) => ({ company_id: C, kind: "site", pattern: s.domain, category: "work", seed_batch_id: B })),
    ], { defaultToNull: false }),
    "app rules",
  );
  count("app_usage", appAgg.size);
  count("site_usage", siteAgg.size);

  // Heartbeats for the last hour (working members)
  const hbs: Insert<"device_heartbeats">[] = [];
  for (const l of live) {
    if (l.status !== "working" && l.status !== "on_break" && l.status !== "auto_break") continue;
    for (let m = 60; m >= 1; m -= 5) hbs.push({ company_id: C, device_id: l.device_id!, user_id: l.user_id, at: new Date(now.getTime() - m * 60_000).toISOString(), status: l.status, app_version: "1.0.5", queue_depth: 0, seed_batch_id: B });
  }
  await inChunks(hbs, 1000, async (c) => {
    must(await db.from("device_heartbeats").insert(c, { defaultToNull: false }), "heartbeats");
  });

  // ------------------------------------------------------------------ other tenants
  log.step("Creating the other tenants");
  for (const { tenant: t, users } of otherUsers) {
    const created = new Date(now.getTime() - (t.monthsOld * 30 + rng.int(1, 20)) * 86_400_000);
    const co = must(
      await db
        .from("companies")
        .insert({ slug: t.slug, name: t.name, timezone: rng.pick(["Europe/London", "Europe/Berlin", "America/New_York", "Asia/Dubai", "Europe/Lisbon"]), region: "eu-central", plan_id: t.plan, seat_limit: t.seats, status: t.status, require_mfa: t.mfa, created_at: created.toISOString(), seed_batch_id: B }, { defaultToNull: false })
        .select()
        .single(),
      `company ${t.slug}`,
    );
    const span = Math.max(1, now.getTime() - created.getTime());
    must(
      await db.from("memberships").insert(
        users.map((u, i) => ({
          company_id: co.id, user_id: u.id, role: i < 2 ? "admin" : "employee", is_owner: i === 0, username: u.username, status: "active", monitoring_consent_at: i < 2 ? null : created.toISOString(),
          title: i === 0 ? "Owner" : null, joined_at: new Date(created.getTime() + (i === 0 ? 0 : (span * Math.pow(rng.next(), 0.7)))).toISOString(), seed_batch_id: B,
        }))
      , { defaultToNull: false }),
      `memberships ${t.slug}`,
    );
    count("memberships", users.length);
    // Both admins enrolled in two-step verification where the company requires it, except one
    // straggler at Northwind so access reviews have something to flag.
    if (t.mfa) {
      const admins = users.slice(0, 2).filter((_, i) => !(t.slug === "northwind-hospitality" && i === 1));
      must(await db.rpc("seed_mfa_factors", { p_users: admins.map((u) => u.id) }), `mfa ${t.slug}`);
    }
    const enrolled = users.filter(() => rng.chance(t.status === "onboarding" ? 0 : 0.82));
    if (enrolled.length) {
      const devs = must(
        await db
          .from("devices")
          .insert(enrolled.map((u) => {
            const online = rng.chance(0.86);
            return {
              company_id: co.id, user_id: u.id, name: rng.pick(["MacBook Air", "ThinkPad T14", "Dell Latitude", "Surface Laptop", "XPS 13"]),
              os: rng.pick(["macos", "windows", "windows", "linux"]), app_version: "1.0.5", status: "active", fingerprint: `seed-${u.id}`,
              enrolled_at: new Date(created.getTime() + span * rng.next()).toISOString(), approved_at: created.toISOString(),
              last_heartbeat_at: new Date(now.getTime() - (online ? rng.int(5, 90) * 1000 : rng.int(1, 48) * 3_600_000)).toISOString(), seed_batch_id: B,
            };
          }), { defaultToNull: false })
          .select("id,user_id,last_heartbeat_at"),
        `devices ${t.slug}`,
      );
      count("devices", devs.length);
      must(
        await db.from("live_status").insert(devs.map((d) => {
          const online = Date.now() - new Date(d.last_heartbeat_at!).getTime() < 300_000;
          return { company_id: co.id, user_id: d.user_id, device_id: d.id, status: online ? rng.pick(["working", "working", "working", "on_break"]) : "offline", since: new Date(now.getTime() - rng.int(5, 240) * 60_000).toISOString(), last_heartbeat_at: d.last_heartbeat_at, seed_batch_id: B };
        }), { defaultToNull: false }),
        `live ${t.slug}`,
      );
    }
    const base = { company_id: co.id, approved_by: reza.id, seed_batch_id: B };
    const pols: Insert<"capture_policies">[] =
      t.policy === "active"
        ? [{ ...base, version: 1, status: "retired", screenshots_enabled: false, approved_at: created.toISOString(), activated_at: created.toISOString() }, { ...base, version: 2, status: "active", screenshots_enabled: true, approved_at: new Date(now.getTime() - 40 * 86_400_000).toISOString(), activated_at: new Date(now.getTime() - 40 * 86_400_000).toISOString() }]
        : t.policy === "pending"
          ? [{ ...base, version: 1, status: "active", screenshots_enabled: false, approved_at: created.toISOString(), activated_at: created.toISOString() }, { ...base, version: 2, status: "retired", screenshots_enabled: true, capture_interval_minutes: 10, approved_at: new Date(now.getTime() - 5 * 3_600_000).toISOString(), activated_at: new Date(now.getTime() - 5 * 3_600_000).toISOString() }]
          : [{ ...base, version: 1, status: "active", screenshots_enabled: false, approved_at: created.toISOString(), activated_at: created.toISOString() }];
    must(await db.from("capture_policies").insert(pols, { defaultToNull: false }), `policies ${t.slug}`);
    must(await db.from("departments").insert([{ company_id: co.id, name: "Operations", seed_batch_id: B }, { company_id: co.id, name: "Guest services", seed_batch_id: B }], { defaultToNull: false }), `departments ${t.slug}`);
  }
  log.ok(`${TENANTS.length} more tenants`);

  // ------------------------------------------------------------------ platform
  must(
    await db.from("provisioning_requests").insert([
      { company_name: "Harborview Suites", contact_name: "Elena Novak", contact_email: `elena@harborview.example`, seats: 22, plan_id: "basic", source: "owner_invite", seed_batch_id: B },
      { company_name: "Coastline Lodging", contact_name: "Priya Raman", contact_email: "priya@coastline.example", seats: 90, plan_id: "pro", source: "sales", seed_batch_id: B },
      { company_name: "Pinecrest Cabins", contact_name: "Owen Blake", contact_email: "owen@pinecrest.example", seats: 18, plan_id: "basic", source: "demo_form", created_at: new Date(now.getTime() - 9 * 86_400_000).toISOString(), seed_batch_id: B },
    ], { defaultToNull: false }),
    "provisioning",
  );

  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
  must(
    await db.from("audit_log").insert([
      { company_id: C, actor_user_id: reza.id, actor_label: "Reza Malik", action: "policy.approve", target_type: "capture_policy", target_id: v3.id, metadata: { version: 3 }, created_at: new Date(v3.approved_at!).toISOString(), seed_batch_id: B },
      { company_id: C, actor_user_id: userOf("aisha.khan").id, actor_label: "Aisha Khan", action: "report.export", target_type: "report", target_id: "attendance", metadata: { format: "csv" }, created_at: at(4.5), seed_batch_id: B },
      { company_id: C, actor_user_id: userOf("aisha.khan").id, actor_label: "Aisha Khan", action: "capture.flag", target_type: "capture", subject_user_id: userOf("meilin.chen").id, reason: "Window looked unrelated to the project", created_at: at(0.2), seed_batch_id: B },
      { company_id: C, actor_user_id: userOf("aisha.khan").id, actor_label: "Aisha Khan", action: "capture.view", target_type: "capture", subject_user_id: userOf("daniel.reyes").id, reason: "Checking a guest complaint timeline", created_at: at(26), seed_batch_id: B },
      { company_id: C, actor_user_id: userOf("aisha.khan").id, actor_label: "Aisha Khan", action: "leave.approve", target_type: "leave_request", subject_user_id: userOf("tomas.barros").id, created_at: at(9 * 24), seed_batch_id: B },
      { company_id: null, actor_user_id: reza.id, actor_label: "Reza Malik", action: "company.provision", target_type: "company", target_id: "skyline-stays", created_at: at(1.3), seed_batch_id: B },
      { company_id: null, actor_user_id: null, actor_label: "System", action: "retention.run", target_type: "retention_run", metadata: { captures_deleted: 1284 }, created_at: at(2.4), seed_batch_id: B },
    ], { defaultToNull: false }),
    "audit",
  );

  const comps = ["api", "database", "auth", "storage", "realtime", "jobs", "desktop_ingest"] as const;
  const health: Insert<"health_checks">[] = [];
  for (let h = 30 * 24; h >= 1; h--) {
    for (const c of comps) {
      const degraded = (c === "jobs" && h < 2) || rng.chance(0.002);
      health.push({ component: c, status: degraded ? "degraded" : "healthy", latency_ms: c === "api" ? rng.int(140, 260) : rng.int(8, 60), at: at(h), seed_batch_id: B });
    }
  }
  await inChunks(health, 1000, async (c) => {
    must(await db.from("health_checks").insert(c, { defaultToNull: false }), "health");
  });
  const runs: Insert<"retention_runs">[] = Array.from({ length: 14 }, (_, i) => ({
    started_at: at((i + 1) * 24), finished_at: at((i + 1) * 24 - 0.01), status: "ok", captures_deleted: rng.int(900, 1500),
    objects_deleted: rng.int(900, 1500), bytes_freed: rng.int(80, 160) * 1_000_000, triggered_by: "schedule", seed_batch_id: B,
  }));
  must(await db.from("retention_runs").insert(runs, { defaultToNull: false }), "retention runs");
  const jobsBefore = must(await db.from("jobs").select("id,last_run_at,last_status,attempts,last_error,next_run_at"), "jobs snapshot");
  await db.from("jobs").update({ last_run_at: at(0.4), last_status: "retrying", attempts: 1, last_error: "Rollup lag 42 s; retrying" }).eq("id", "stale_devices");
  await db.from("jobs").update({ last_run_at: at(0.6), last_status: "ok", next_run_at: at(-0.4) }).eq("id", "capture_retention");
  await db.from("jobs").update({ last_run_at: at(11), last_status: "ok", next_run_at: at(-13) }).eq("id", "attendance_rollup");

  must(
    await db.from("seed_batches").update({ status: "loaded", counts: { ...counts, _jobs_before: jobsBefore } }).eq("id", B),
    "finish batch",
  );
  // Kept outside the batch on purpose: the history of loading and deleting demo data survives deletes.
  must(
    await db.from("audit_log").insert({ company_id: null, actor_user_id: opts.createdBy ?? null, actor_label: opts.createdBy ? "Platform admin" : "Seed CLI", action: "seed.load", target_type: "seed_batch", target_id: B, metadata: { timezone: tz, counts } }, { defaultToNull: false }),
    "audit seed.load",
  );
  return {
    batchId: B,
    timezone: tz,
    counts,
    logins: [
      { role: "Super admin", email: reza.email },
      { role: "Company owner (admin)", email: `aisha.khan@${DEMO_DOMAIN}` },
      { role: "Employee", email: `daniel.reyes@${DEMO_DOMAIN}` },
    ],
  };
}
