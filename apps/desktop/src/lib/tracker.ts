/**
 * The tracker engine. Every user action is applied locally first, then queued with its real
 * timestamp and sent in order, so time is correct even after hours offline (up to the server's
 * 24-hour window). After the queue drains, local state is reconciled with the server.
 */
import { POLICY_DEFAULTS, type SkipReason } from "@dreampulse/config";
import {
  dailyGoalSeconds,
  decideCapture,
  isPrivateWindow,
  siteFromWindow,
  localDate,
  nextIdleState,
  parseHHMM,
  weekdayOf,
  zonedTime,
  type IdleState,
} from "@dreampulse/core";
import type { Row } from "@dreampulse/db";
import { WEB_URL } from "./config";
import { APP_VERSION, activeWindow, captureScreen, deviceInfo, ensureAutostart, idleSeconds, setTrayStatus } from "./native";
import { store } from "./store";
import { errorCode, supabase } from "./supabase";

export type Status = "clocked_out" | "working" | "on_break" | "auto_break" | "paused";
export type Membership = { company_id: string; company_name: string; company_slug: string; timezone: string; role: string; username: string | null; monitoring_consent_at?: string | null };
export type Project = { id: string; code: string; name: string; color: string | null };
export type LocalEntry = { kind: "work" | "break" | "auto_break" | "idle"; project_id: string | null; start: number; end: number | null };
export type Policy = Row<"capture_policies">;
export type Remembered = { identifier: string; name: string | null };
export type Shift = { name: string; start: string; end: string; startAt: number; endAt: number; goalSeconds: number } | null;

export type TrackerState = {
  phase: "boot" | "signed_out" | "locked" | "admin" | "choose_company" | "acknowledge" | "ready";
  user: { id: string; name: string; birthday: string | null } | null;
  /** The last account used on this computer, offered again on the sign-in screen. */
  remembered: Remembered | null;
  /** Today's birthday wish, from the company's admin. */
  birthday: { from: string | null } | null;
  memberships: Membership[];
  company: Membership | null;
  device: { id: string; status: string } | null;
  policy: Policy | null;
  projects: Project[];
  entries: LocalEntry[];
  shift: Shift;
  idle: { seconds: number; state: IdleState };
  sync: { lastOk: number | null; depth: number; online: boolean; problem: string | null; heartbeatSeconds: number };
  capture: { nextAt: number | null; lastAt: number | null; lastSkip: SkipReason | null };
  busy: boolean;
  notice: string | null;
};

const HEARTBEAT_MS = 60_000;
const ACTIVITY_MS = 60_000;
const POLL_MS = 5_000;

const initial: TrackerState = {
  phase: "boot",
  user: null,
  remembered: null,
  birthday: null,
  memberships: [],
  company: null,
  device: null,
  policy: null,
  projects: [],
  entries: [],
  shift: null,
  idle: { seconds: 0, state: "active" },
  sync: { lastOk: null, depth: 0, online: true, problem: null, heartbeatSeconds: HEARTBEAT_MS / 1000 },
  capture: { nextAt: null, lastAt: null, lastSkip: null },
  busy: false,
  notice: null,
};

// --------------------------------------------------------------------------------------------
// Derived values (pure, exported for the UI and tests)
// --------------------------------------------------------------------------------------------
export function statusOf(entries: LocalEntry[]): Status {
  const open = entries.find((e) => e.end === null);
  if (!open) return "clocked_out";
  return open.kind === "work" ? "working" : open.kind === "break" ? "on_break" : open.kind === "auto_break" ? "auto_break" : "paused";
}

export function currentProject(entries: LocalEntry[]): string | null {
  const open = entries.find((e) => e.end === null);
  if (open?.kind === "work") return open.project_id;
  // On a break, the project to resume is the last one worked on.
  return [...entries].reverse().find((e) => e.kind === "work")?.project_id ?? null;
}

export function totals(entries: LocalEntry[], now: number) {
  let work = 0, breaks = 0, logged = 0;
  const byProject = new Map<string, number>();
  for (const e of entries) {
    const s = Math.max(0, Math.round(((e.end ?? now) - e.start) / 1000));
    if (e.kind === "work") {
      work += s;
      if (e.project_id) {
        logged += s;
        byProject.set(e.project_id, (byProject.get(e.project_id) ?? 0) + s);
      }
    } else if (e.kind === "break" || e.kind === "auto_break") breaks += s;
  }
  const first = entries.length ? Math.min(...entries.map((e) => e.start)) : null;
  return { work, breaks, logged, unlogged: work - logged, byProject, clockedInAt: first };
}

/** The open project segment's elapsed seconds, for the "Project timer". */
export function projectRunSeconds(entries: LocalEntry[], projectId: string | null, now: number) {
  if (!projectId) return 0;
  return entries.filter((e) => e.kind === "work" && e.project_id === projectId).reduce((a, e) => a + Math.max(0, Math.round(((e.end ?? now) - e.start) / 1000)), 0);
}

// --------------------------------------------------------------------------------------------
// Store
// --------------------------------------------------------------------------------------------
let state = initial;
const listeners = new Set<() => void>();
function set(patch: Partial<TrackerState> | ((s: TrackerState) => Partial<TrackerState>)) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  listeners.forEach((l) => l());
}
export const tracker = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

// Activity accumulated between flushes. Window titles never leave this process.
let activeSecondsThisMinute = 0;
let minuteStart = Date.now();
const samples: { started_at: string; seconds: number; active_seconds: number }[] = [];
const appSeconds = new Map<string, { at: string; app_name: string; project_id: string | null; seconds: number }>();
const siteSeconds = new Map<string, { at: string; domain: string; seconds: number }>();
let timers: ReturnType<typeof setInterval>[] = [];
let flushing = false;

// --------------------------------------------------------------------------------------------
// Session and context
// --------------------------------------------------------------------------------------------
export async function boot() {
  const remembered = await loadRemembered();
  set({ remembered });
  const { data } = await supabase.auth.getSession();
  if (!data.session) return set({ phase: "signed_out" });
  // The sign-in is kept on this computer: the day starts on the home screen, one click from clock-in.
  await start();
}

// Set while "Clock in" on the home screen is opening the company, so it clocks in once ready.
let clockInWhenReady = false;

async function loadRemembered(): Promise<Remembered | null> {
  const raw = await store.get("remembered");
  try {
    return raw ? (JSON.parse(raw) as Remembered) : null;
  } catch {
    return null;
  }
}

async function remember(r: Remembered | null) {
  await store.set("remembered", r ? JSON.stringify(r) : "");
  set({ remembered: r && r.identifier ? r : null });
}

/** Home screen "Clock in": opens the chosen organization and clocks in, without the password again. */
export async function clockInTo(companyId: string): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    set({ phase: "signed_out" });
    return "Your session ended. Enter your password to sign in again.";
  }
  clockInWhenReady = true;
  set({ busy: true, notice: null });
  try {
    await chooseCompany(companyId);
  } finally {
    clockInWhenReady = false;
    set({ busy: false });
  }
  return null;
}

/** Re-reads the person's organizations (the refresh button on the home screen). */
export async function reloadOrganizations() {
  await loadContext();
}

/** Forget the remembered account on this computer (and sign it out). */
export async function forgetAccount() {
  await signOut();
  await remember(null);
}

/** Opens the person's day. A failure here is not a sign-in problem, so it says what happened and tries again. */
async function start() {
  try {
    await loadContext();
  } catch (e) {
    console.error("Could not open the day", e);
    const reason = e instanceof Error ? e.message : String(e);
    set({ phase: "boot", busy: false, notice: `You are signed in, but DreamPulse could not open your day. Trying again… (${reason.slice(0, 160)})` });
    retrySoon();
  }
}

function retrySoon() {
  setTimeout(() => void (state.phase === "boot" && start()), 15_000);
}

export async function signIn(identifier: string, password: string): Promise<string | null> {
  try {
    const res = await fetch(`${WEB_URL}/api/desktop/session`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier, password }) }).catch(() => null);
    const body = ((await res?.json().catch(() => null)) ?? {}) as { error?: string; access_token?: string; refresh_token?: string };
    if (!body.access_token || !body.refresh_token) {
      // The website answered with a reason (wrong password, too many attempts): show it.
      if (body.error) return body.error;
      // The website is unreachable. An email can sign in against the same accounts directly; only
      // "company / username" needs the website to look the person up.
      if (!identifier.includes("@")) return "The sign-in service cannot be reached. Use your email address, or try again later.";
      const direct = await supabase.auth.signInWithPassword({ email: identifier.trim().toLowerCase(), password });
      if (direct.error) return /invalid/i.test(direct.error.message) ? "That email, username or password is not right." : "Could not sign in. Check your connection and try again.";
      body.access_token = direct.data.session.access_token;
      body.refresh_token = direct.data.session.refresh_token;
    }
    const { error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    if (error) return "Could not start your session.";
    await remember({ identifier: identifier.trim(), name: null });
    await start();
    return null;
  } catch {
    return "DreamPulse is not reachable. Check your connection.";
  }
}

export async function signOut() {
  if (statusOf(state.entries) !== "clocked_out") await act("clock_out", {}, () => closeOpen(Date.now()));
  await flush();
  stopLoops();
  await supabase.auth.signOut({ scope: "local" });
  await store.set("company", null);
  state = { ...initial, phase: "signed_out", remembered: state.remembered };
  listeners.forEach((l) => l());
  await setTrayStatus("DreamPulse · signed out");
}

async function loadContext() {
  const { data, error } = await supabase.rpc("my_context");
  if (error && errorCode(error) !== "auth") {
    // Offline or server unreachable at start-up: keep the saved sign-in and try again shortly.
    set({ phase: "boot", notice: "Waiting for a connection…" });
    retrySoon();
    return;
  }
  if (error || !data) return set({ phase: "signed_out", notice: "Your session ended. Sign in again." });
  const ctx = data as unknown as { user_id: string; profile: { full_name: string; date_of_birth?: string | null } | null; memberships: Membership[] };
  const memberships = ctx.memberships ?? [];
  // Admins manage the company on the web and do not clock in.
  const tracked = memberships.filter((m) => m.role !== "admin");
  set({ user: { id: ctx.user_id, name: ctx.profile?.full_name ?? "You", birthday: ctx.profile?.date_of_birth ?? null }, memberships: tracked });
  if (state.remembered) void remember({ ...state.remembered, name: ctx.profile?.full_name ?? null });
  if (memberships.length && !tracked.length) return set({ phase: "admin", notice: null });
  if (!memberships.length) return set({ phase: "choose_company", notice: "Your account is not part of an active company. Ask your admin." });
  const saved = await store.get("company");
  const pick = tracked.find((m) => m.company_id === saved) ?? (tracked.length === 1 ? tracked[0] : null);
  if (!pick) return set({ phase: "choose_company" });
  await chooseCompany(pick.company_id);
}

export async function chooseCompany(companyId: string) {
  const company = state.memberships.find((m) => m.company_id === companyId);
  if (!company) return;
  await store.set("company", companyId);
  set({ company, busy: true });
  await ensureDevice();
  await refresh();
  void checkBirthday();
  // null: not accepted yet. undefined: an older server without consent; it does not ask.
  // Clocked out: the home screen. Clocked in (or just asked to clock in): the tracker.
  const home = statusOf(state.entries) === "clocked_out" && !clockInWhenReady;
  set({ phase: company.monitoring_consent_at === null ? "acknowledge" : home ? "locked" : "ready" });
  set({ busy: false });
  if (clockInWhenReady && state.phase === "ready" && statusOf(state.entries) === "clocked_out") await clockIn(state.projects[0]?.id ?? null);
  startLoops();
  if (!(await store.get("autostart_set"))) {
    await ensureAutostart();
    await store.set("autostart_set", "1");
  }
}

async function ensureDevice() {
  const c = state.company!;
  let fingerprint = await store.get("fingerprint");
  if (!fingerprint) {
    fingerprint = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
    await store.set("fingerprint", fingerprint);
  }
  const info = await deviceInfo();
  const { data, error } = await supabase.rpc("enroll_device", {
    p_company: c.company_id, p_name: info.hostname, p_os: info.os, p_os_version: info.osVersion, p_app_version: APP_VERSION, p_fingerprint: fingerprint,
  });
  if (!error && data) {
    const d = data as unknown as Row<"devices">;
    await store.set(`device:${c.company_id}`, JSON.stringify({ id: d.id, status: d.status }));
    set({ device: { id: d.id, status: d.status } });
  } else {
    const cached = await store.get(`device:${c.company_id}`);
    if (cached) set({ device: JSON.parse(cached) });
  }
}

/** On the person's birthday, the app shows a wish from their company's admin. */
async function checkBirthday() {
  const c = state.company, b = state.user?.birthday;
  if (!c || !b) return set({ birthday: null });
  if (localDate(Date.now(), c.timezone).slice(5) !== b.slice(5)) return set({ birthday: null });
  const { data } = await supabase.rpc("company_sender", { p_company: c.company_id });
  set({ birthday: { from: (data as string | null) ?? null } });
}

export function dismissBirthday() {
  set({ birthday: null });
}

/** The one-time agreement to share work activity with the company (also offered on the web). */
export async function acknowledge(): Promise<string | null> {
  const c = state.company!;
  const { data, error } = await supabase.rpc("give_monitoring_consent", { p_company: c.company_id });
  if (error) return errorCode(error) === null ? "DreamPulse is not reachable. Check your connection." : error.message;
  const company = { ...c, monitoring_consent_at: (data as unknown as string) ?? new Date().toISOString() };
  set({ company, memberships: state.memberships.map((m) => (m.company_id === c.company_id ? company : m)), phase: statusOf(state.entries) === "clocked_out" ? "locked" : "ready" });
  return null;
}

/** Pulls today's time, projects, policy and shift from the server. Skipped while ops are queued. */
export async function refresh() {
  const c = state.company;
  if (!c || !state.user) return;
  const uid = state.user.id;
  const day = localDate(Date.now(), c.timezone);
  const dayStart = zonedTime(day, 0, c.timezone).toISOString();

  const [teams, policy, shifts] = await Promise.all([
    supabase.from("team_members").select("team_id").eq("company_id", c.company_id).eq("user_id", uid),
    supabase.from("capture_policies").select("*").eq("company_id", c.company_id).eq("status", "active").maybeSingle(),
    supabase.from("shift_assignments").select("effective_from, effective_to, shift:shifts(name, starts_at, ends_at, break_minutes, weekdays)").eq("company_id", c.company_id).eq("user_id", uid).lte("effective_from", day).or(`effective_to.is.null,effective_to.gte.${day}`),
  ]);
  if (teams.error) return set((s) => ({ sync: { ...s.sync, online: false } }));

  const teamIds = (teams.data ?? []).map((t) => t.team_id);
  const filter = teamIds.length ? `user_id.eq.${uid},team_id.in.(${teamIds.join(",")})` : `user_id.eq.${uid}`;
  const { data: assigned } = await supabase.from("project_assignments").select("project:projects(id, code, name, color, status)").eq("company_id", c.company_id).or(filter);
  const seen = new Map<string, Project>();
  for (const r of assigned ?? []) if (r.project && r.project.status === "active") seen.set(r.project.id, { id: r.project.id, code: r.project.code, name: r.project.name, color: r.project.color });

  const wd = weekdayOf(day);
  const s = (shifts.data ?? []).map((a) => a.shift).find((x) => x && (x.weekdays as number[]).includes(wd));
  let shift: Shift = null;
  if (s) {
    const startMin = parseHHMM(s.starts_at.slice(0, 5));
    let endMin = parseHHMM(s.ends_at.slice(0, 5));
    if (endMin <= startMin) endMin += 1440;
    shift = { name: s.name, start: s.starts_at.slice(0, 5), end: s.ends_at.slice(0, 5), startAt: zonedTime(day, startMin, c.timezone).getTime(), endAt: zonedTime(day, endMin, c.timezone).getTime(), goalSeconds: dailyGoalSeconds(startMin, endMin, s.break_minutes) };
  }
  set({ projects: [...seen.values()].sort((a, b) => a.name.localeCompare(b.name)), policy: policy.data ?? null, shift });

  if ((await store.depth()) > 0) return; // local state is ahead of the server until the queue drains
  const { data: rows, error } = await supabase
    .from("time_entries")
    .select("kind, project_id, started_at, ended_at")
    .eq("company_id", c.company_id)
    .eq("user_id", uid)
    .or(`started_at.gte.${dayStart},ended_at.is.null,ended_at.gte.${dayStart}`)
    .order("started_at");
  if (error) return;
  const start = Date.parse(dayStart);
  set({ entries: (rows ?? []).map((r) => ({ kind: r.kind as LocalEntry["kind"], project_id: r.project_id, start: Math.max(start, Date.parse(r.started_at)), end: r.ended_at ? Date.parse(r.ended_at) : null })) });
  updateTray();
}

// --------------------------------------------------------------------------------------------
// Actions
// --------------------------------------------------------------------------------------------
function closeOpen(at: number): LocalEntry[] {
  return state.entries.map((e) => (e.end === null ? { ...e, end: at } : e));
}

async function act(fn: string, args: Record<string, unknown>, apply: () => LocalEntry[], at = Date.now()) {
  const c = state.company!;
  set({ entries: apply(), notice: null });
  updateTray();
  await store.enqueue(fn, { p_company: c.company_id, p_at: new Date(at).toISOString(), p_device: state.device?.id ?? null, p_source: "desktop", ...args });
  void flush();
}

const open = (kind: LocalEntry["kind"], project: string | null, at: number): LocalEntry[] => [...closeOpen(at), { kind, project_id: kind === "work" ? project : null, start: at, end: null }];

export async function clockIn(project: string | null) {
  const at = Date.now();
  resetIdle();
  await act("clock_in", { p_project: project }, () => open("work", project, at), at);
  // One screenshot at clock-in, once the server has the clock-in.
  void (async () => {
    if (await queueDrained(20_000)) await captureNow();
  })();
}
export function switchProject(project: string | null) {
  if (statusOf(state.entries) === "clocked_out") return clockIn(project);
  const at = Date.now();
  return act("resume_work", { p_project: project }, () => open("work", project, at), at);
}
export function resume() {
  const at = Date.now();
  resetIdle();
  return act("resume_work", { p_project: currentProject(state.entries) }, () => open("work", currentProject(state.entries), at), at);
}
export function takeBreak() {
  const at = Date.now();
  return act("start_break", { p_auto: false }, () => open("break", null, at), at);
}
export function pause() {
  const at = Date.now();
  return act("pause_tracking", {}, () => open("idle", null, at), at);
}
export async function clockOut() {
  // One screenshot at clock-out, taken while the day is still open. Never blocks for long.
  if (statusOf(state.entries) !== "clocked_out") await Promise.race([captureNow(), sleep(8_000)]);
  const at = Date.now();
  await act("clock_out", {}, () => closeOpen(at), at);
  await lock();
}

/** After clock-out the app goes back to the home screen. The sign-in is kept on this computer. */
async function lock() {
  await flushActivity();
  await queueDrained(10_000);
  set({ phase: "locked", busy: false, notice: null, capture: { nextAt: null, lastAt: null, lastSkip: null } });
  await setTrayStatus("DreamPulse · clocked out");
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function queueDrained(timeoutMs: number) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (!flushing && (await store.depth()) === 0) return true;
    await sleep(500);
    void flush();
  }
  return false;
}

// --------------------------------------------------------------------------------------------
// Sync
// --------------------------------------------------------------------------------------------
export async function flush() {
  if (flushing) return;
  flushing = true;
  let problem: string | null = null;
  let online = true;
  let hadOps = false;
  try {
    for (;;) {
      const ops = await store.pending(25);
      if (!ops.length) break;
      hadOps = true;
      let stop = false;
      for (const op of ops) {
        const { error } = await supabase.rpc(op.fn as "heartbeat", op.args as never);
        if (!error) {
          await store.remove(op.id);
          continue;
        }
        const code = errorCode(error);
        if (code === null || code === "auth") {
          online = code !== null;
          if (code === "auth") problem = "Your session expired. Sign in again to sync.";
          await store.bump(op.id);
          stop = true;
          break;
        }
        // The server refused this event for good (for example, older than 24 hours).
        // Drop it, say so, and let the server's record win.
        problem = error.message;
        await store.remove(op.id);
      }
      if (stop) break;
    }
  } finally {
    flushing = false;
  }
  const depth = await store.depth();
  set((s) => ({ sync: { ...s.sync, depth, online, problem: problem ?? (depth ? s.sync.problem : null), lastOk: online && depth === 0 ? Date.now() : s.sync.lastOk } }));
  if (hadOps && depth === 0) await refresh();
}

async function heartbeat() {
  const c = state.company;
  if (!c) return;
  // Started offline: the computer still has to be registered.
  if (!state.device) await ensureDevice();
  const d = state.device;
  if (!d) return;
  const { data, error } = await supabase.rpc("heartbeat", { p_company: c.company_id, p_device: d.id, p_queue_depth: await store.depth(), p_app_version: APP_VERSION });
  if (error) {
    if (errorCode(error) === "device_unknown") await ensureDevice();
    return set((s) => ({ sync: { ...s.sync, online: errorCode(error) !== null } }));
  }
  const r = data as unknown as { device_status: string; policy: Policy | null };
  set((s) => ({ device: { id: d.id, status: r.device_status }, policy: r.policy ?? s.policy, sync: { ...s.sync, online: true, lastOk: Date.now() } }));
  if (r.device_status === "revoked") set({ notice: "Your admin removed this computer. Time is not sent from it any more." });
  await flush();
}

// --------------------------------------------------------------------------------------------
// Idle, activity and captures
// --------------------------------------------------------------------------------------------
function resetIdle() {
  set({ idle: { seconds: 0, state: "active" } });
}

async function poll() {
  const status = statusOf(state.entries);
  const idle = await idleSeconds();
  const p = state.policy;
  const policy = { warningSeconds: p?.idle_warning_seconds ?? POLICY_DEFAULTS.idleWarningSeconds, autoBreakSeconds: p?.auto_break_seconds ?? POLICY_DEFAULTS.autoBreakSeconds, autoResume: p?.auto_resume ?? true };

  if (status === "working" || status === "auto_break") {
    const { state: next, transition } = nextIdleState(state.idle.state, idle, policy);
    set({ idle: { seconds: idle, state: next } });
    if (transition.type === "start_auto_break" && status === "working") {
      // Back-date to when input stopped only if the company's policy says so (visible to employees).
      const at = p?.backdate_idle ? Date.now() - idle * 1000 : Date.now();
      await act("start_break", { p_auto: true }, () => open("auto_break", null, at), at);
    } else if (transition.type === "resume" && status === "auto_break") {
      await resume();
    }
  } else set({ idle: { seconds: idle, state: "active" } });

  if (statusOf(state.entries) === "working") {
    if (idle < POLL_MS / 1000) activeSecondsThisMinute += POLL_MS / 1000;
    const w = await activeWindow();
    const project = currentProject(state.entries);
    if (w && p?.track_apps && !isPrivateWindow(w.app_name, w.title)) {
      const hour = new Date();
      hour.setMinutes(0, 0, 0);
      const key = `${hour.getTime()}|${w.app_name}|${project}`;
      const cur = appSeconds.get(key) ?? { at: hour.toISOString(), app_name: w.app_name.slice(0, 120), project_id: project, seconds: 0 };
      cur.seconds += POLL_MS / 1000;
      appSeconds.set(key, cur);
    }
    const domain = w && p?.track_websites && !isPrivateWindow(w.app_name, w.title) ? siteFromWindow(w.app_name, w.title) : null;
    if (domain) {
      const hour = new Date();
      hour.setMinutes(0, 0, 0);
      const key = `${hour.getTime()}|${domain}`;
      const cur = siteSeconds.get(key) ?? { at: hour.toISOString(), domain, seconds: 0 };
      cur.seconds += POLL_MS / 1000;
      siteSeconds.set(key, cur);
    }
  }
  if (Date.now() - minuteStart >= 60_000) {
    if (statusOf(state.entries) === "working") samples.push({ started_at: new Date(minuteStart).toISOString(), seconds: 60, active_seconds: Math.min(60, activeSecondsThisMinute) });
    minuteStart = Date.now();
    activeSecondsThisMinute = 0;
  }
  await maybeCapture();
}

async function flushActivity() {
  if (!state.company || (!samples.length && !appSeconds.size && !siteSeconds.size)) return;
  const s = samples.splice(0), apps = [...appSeconds.values()], sites = [...siteSeconds.values()];
  appSeconds.clear();
  siteSeconds.clear();
  await store.enqueue("record_activity", { p_company: state.company.company_id, p_device: state.device?.id, p_samples: s, p_apps: apps, p_sites: sites });
  void flush();
}

async function maybeCapture() {
  const p = state.policy;
  const now = Date.now();
  if (!p?.screenshots_enabled || state.device?.status !== "active") return set((s) => ({ capture: { ...s.capture, nextAt: null } }));
  const interval = (p.capture_interval_minutes ?? POLICY_DEFAULTS.captureIntervalMinutes) * 60_000;
  if (statusOf(state.entries) === "clocked_out") return set((s) => ({ capture: { ...s.capture, nextAt: null } }));
  if (state.capture.nextAt === null) {
    // Opened while already clocked in (a restart): take one shortly, then every interval.
    return set((s) => ({ capture: { ...s.capture, nextAt: now + Math.min(interval, 60_000) } }));
  }
  if (now < state.capture.nextAt) return;
  set((s) => ({ capture: { ...s.capture, nextAt: now + interval } }));
  await shoot(now);
}

/** A screenshot right now (clock-in and clock-out), then the regular interval restarts. */
async function captureNow() {
  const p = state.policy;
  if (!p?.screenshots_enabled || state.device?.status !== "active" || !state.company || !state.user) return;
  const now = Date.now();
  set((s) => ({ capture: { ...s.capture, nextAt: now + (p.capture_interval_minutes ?? POLICY_DEFAULTS.captureIntervalMinutes) * 60_000 } }));
  await shoot(now);
}

async function shoot(now: number) {
  const p = state.policy!;
  const status = statusOf(state.entries);
  const w = await activeWindow();
  const decision = decideCapture({
    screenshotsEnabled: true,
    status,
    // The window is clock-in to clock-out: being clocked in is the whole condition.
    insideWorkWindow: true,
    workWindowOnly: false,
    privateWindow: w ? isPrivateWindow(w.app_name, w.title) : false,
    skipPrivateWindows: p.skip_private_windows,
  });
  if (!decision.capture) {
    if (decision.skip) set((s) => ({ capture: { ...s.capture, lastSkip: decision.skip } }));
    // Skips during work are recorded so the employee and admin see a gap was intentional.
    if (decision.skip === "private_window" && status !== "clocked_out") {
      await supabase.rpc("record_capture", { p_company: state.company!.company_id, p_device: state.device!.id, p_captured_at: new Date(now).toISOString(), p_storage_path: null as unknown as string, p_skipped_reason: decision.skip });
    }
    return;
  }
  try {
    const shot = await captureScreen(1600, 70);
    if (!shot) return;
    const c = state.company!, uid = state.user!.id;
    const path = `${c.company_id}/${uid}/${localDate(now, c.timezone)}/${crypto.randomUUID()}.jpg`;
    const bytes = Uint8Array.from(atob(shot.jpeg_base64), (ch) => ch.charCodeAt(0));
    const up = await supabase.storage.from("captures").upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (up.error) return;
    const { error } = await supabase.rpc("record_capture", {
      p_company: c.company_id, p_device: state.device!.id, p_captured_at: new Date(now).toISOString(), p_storage_path: path, p_skipped_reason: null as unknown as string,
      p_app_name: w?.app_name?.slice(0, 120), p_domain: w && p.track_websites ? (siteFromWindow(w.app_name, w.title) ?? undefined) : undefined, p_width: shot.width, p_height: shot.height, p_bytes: shot.bytes,
    });
    if (error) await supabase.storage.from("captures").remove([path]);
    else set((s) => ({ capture: { ...s.capture, lastAt: now, lastSkip: null } }));
  } catch {
    // Capture failures never interrupt time tracking.
  }
}

// --------------------------------------------------------------------------------------------
// Loops and tray
// --------------------------------------------------------------------------------------------
function updateTray() {
  const st = statusOf(state.entries);
  const label = st === "working" ? "tracking" : st === "on_break" ? "on a break" : st === "auto_break" ? "automatic break" : st === "paused" ? "paused" : "not clocked in";
  void setTrayStatus(`DreamPulse · ${label}`);
}

function startLoops() {
  stopLoops();
  timers = [setInterval(poll, POLL_MS), setInterval(heartbeat, HEARTBEAT_MS), setInterval(flushActivity, ACTIVITY_MS), setInterval(() => void refresh(), 5 * 60_000)];
  void heartbeat();
  window.addEventListener("online", onOnline);
}
function stopLoops() {
  timers.forEach(clearInterval);
  timers = [];
  window.removeEventListener("online", onOnline);
}
const onOnline = () => void flush();

export function dismissNotice() {
  set({ notice: null });
}
