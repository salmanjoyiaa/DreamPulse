"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { StatusBadge } from "../_components/status-badge";
import { employeeNav } from "../_lib/nav-groups";

type AttendanceStatus = "working" | "manual_break" | "clocked_out";

type ProjectRow = { id: string; name: string; code?: string };

type ProjectSeconds = { projectId: string | null; name: string; seconds: number };

type BreakRow = {
  kind: string;
  label: string;
  startedAt: string;
  endedAt?: string | null;
  seconds: number;
};

type TimelineSeg = {
  kind: "work" | "break" | "unlogged";
  start: string;
  end: string;
  projectId?: string | null;
};

type WeeklyDay = { date: string; label: string; netWorkSeconds: number; isToday?: boolean };

type ShiftInfo = {
  name: string | null;
  startTime: string | null;
  endTime: string | null;
  goalSeconds: number;
  timezone: string | null;
};

type LivePayload = {
  status?: AttendanceStatus;
  projectId?: string | null;
  projectName?: string | null;
  startedAt?: string | null;
  serverAt?: string;
  workedSeconds?: number;
  netWorkSeconds?: number;
  loggedSeconds?: number;
  unloggedSeconds?: number;
  breakSeconds?: number;
  goalSeconds?: number;
  interactionPct?: number;
  shift?: ShiftInfo | null;
  clockInAt?: string | null;
  projectSeconds?: ProjectSeconds[];
  breaks?: BreakRow[];
  breakCount?: { manual: number; auto: number };
  timeline?: TimelineSeg[];
  weekly?: WeeklyDay[];
};

type Shot = {
  id: string;
  capturedAt?: string;
  url?: string | null;
  signedUrl?: string | null;
  captureStatus?: string;
  skipReason?: string | null;
};

function formatHms(totalSeconds: number, withSeconds = true) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (withSeconds) {
    return {
      main: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      frac: `:${String(sec).padStart(2, "0")}`,
      compact: h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`,
      label: `${h}h ${String(m).padStart(2, "0")}m`,
    };
  }
  return {
    label: `${h}h ${String(m).padStart(2, "0")}m`,
    compact: h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`,
  };
}

function formatClockTime(iso: string | null | undefined) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatShiftTime(t: string | null | undefined) {
  if (!t) return null;
  const [h, m] = t.split(":");
  return `${h}:${m}`;
}

function weekdayShiftLabel(weekday?: string) {
  if (weekday) return `${weekday} shift`;
  return "Today's shift";
}

const METRIC_TIPS: Record<string, string> = {
  "Logged to projects": "Time counted while a project is selected.",
  Unlogged: "Time while clocked in with no project selected (Unassigned).",
  Breaks: "Manual and auto-idle breaks. Auto-breaks resume when you return; manual breaks need Resume.",
  "Interaction coverage": "Signal that you were active at the keyboard/mouse — not a performance score.",
};

export default function EmployeeDashboardPage() {
  const [status, setStatus] = useState<AttendanceStatus>("clocked_out");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [displayName, setDisplayName] = useState("there");
  const [department, setDepartment] = useState<string | null>(null);
  const [roleLabel, setRoleLabel] = useState("Employee");
  const [greeting, setGreeting] = useState("Hello");
  const [elapsed, setElapsed] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [goalSeconds, setGoalSeconds] = useState(7.5 * 3600);
  const [interactionPct, setInteractionPct] = useState(0);
  const [serverAt, setServerAt] = useState<number | null>(null);
  const [baseWorked, setBaseWorked] = useState(0);
  const [baseLogged, setBaseLogged] = useState(0);
  const [baseUnlogged, setBaseUnlogged] = useState(0);
  const [shift, setShift] = useState<ShiftInfo | null>(null);
  const [clockInAt, setClockInAt] = useState<string | null>(null);
  const [projectSeconds, setProjectSeconds] = useState<ProjectSeconds[]>([]);
  const [breaks, setBreaks] = useState<BreakRow[]>([]);
  const [breakCount, setBreakCount] = useState({ manual: 0, auto: 0 });
  const [timeline, setTimeline] = useState<TimelineSeg[]>([]);
  const [weekly, setWeekly] = useState<WeeklyDay[]>([]);
  const [captures, setCaptures] = useState<Shot[]>([]);
  const [captureOn, setCaptureOn] = useState(false);
  const [showProjectSwitch, setShowProjectSwitch] = useState(false);

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    void refresh();
    const id = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (status !== "working" || !serverAt) {
      setElapsed(baseWorked);
      return;
    }
    const tick = () => {
      const t = Date.now();
      setNowMs(t);
      const delta = Math.max(0, Math.floor((t - serverAt) / 1000));
      setElapsed(baseWorked + delta);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [status, serverAt, baseWorked]);

  async function refresh() {
    try {
      const [meRes, projRes, liveRes, policyRes, shotsRes] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/me/projects"),
        fetch("/api/me/attendance"),
        fetch("/api/policy"),
        fetch("/api/screenshots?mine=1&includeSkipped=1&limit=8"),
      ]);
      if (meRes.ok) {
        const data = await meRes.json();
        setDisplayName(data.profile?.full_name || data.user?.email || "there");
        setRoleLabel(data.membership?.title || data.role || "Employee");
        setDepartment(data.membership?.department || null);
      }
      if (projRes.ok) {
        const data = await projRes.json();
        setProjects(data.projects || data.items || []);
        if (data.shift && !shift) setShift(data.shift);
      }
      if (policyRes.ok) {
        const data = await policyRes.json();
        const p = data.policy;
        setCaptureOn(Boolean(p?.screenshots_enabled ?? p?.screenshotsEnabled));
      }
      if (shotsRes.ok) {
        const data = await shotsRes.json();
        setCaptures(data.items || []);
      }
      if (liveRes.ok) {
        const live = (await liveRes.json()) as LivePayload;
        applyLive(live);
      }
    } catch {
      /* ignore */
    }
  }

  function applyLive(live: LivePayload) {
    if (live.status) setStatus(live.status);
    setProjectId(live.projectId ?? null);
    setProjectName(live.projectName ?? null);
    const worked = live.netWorkSeconds ?? live.workedSeconds ?? 0;
    setBaseWorked(worked);
    setElapsed(worked);
    if (typeof live.loggedSeconds === "number") setBaseLogged(live.loggedSeconds);
    if (typeof live.unloggedSeconds === "number") setBaseUnlogged(live.unloggedSeconds);
    setServerAt(live.serverAt ? new Date(live.serverAt).getTime() : Date.now());
    if (typeof live.breakSeconds === "number") setBreakSeconds(live.breakSeconds);
    if (typeof live.goalSeconds === "number" && live.goalSeconds > 0) setGoalSeconds(live.goalSeconds);
    if (typeof live.interactionPct === "number") setInteractionPct(live.interactionPct);
    if (live.shift) setShift(live.shift);
    setClockInAt(live.clockInAt ?? null);
    setProjectSeconds(live.projectSeconds || []);
    setBreaks(live.breaks || []);
    setBreakCount(live.breakCount || { manual: 0, auto: 0 });
    setTimeline(live.timeline || []);
    setWeekly(live.weekly || []);
  }

  const onBreak = status === "manual_break";
  const clockedIn = status !== "clocked_out";

  const statusForBadge = useMemo(() => {
    if (status === "working") return "working";
    if (status === "manual_break") return "break";
    return "offline";
  }, [status]);

  const clock = formatHms(elapsed);
  const goalPct = Math.min(100, Math.round((elapsed / goalSeconds) * 100));
  const goalDone = formatHms(elapsed, false).label;
  const goalTotal = formatHms(goalSeconds, false).label;
  const remaining = Math.max(0, goalSeconds - elapsed);
  const remainLabel = formatHms(remaining, false).compact;

  const liveDelta =
    status === "working" && serverAt ? Math.max(0, Math.floor((nowMs - serverAt) / 1000)) : 0;
  const liveLogged = baseLogged + (status === "working" && projectId ? liveDelta : 0);
  const liveUnlogged = baseUnlogged + (status === "working" && !projectId ? liveDelta : 0);
  const activeDenominator = Math.max(1, liveLogged + liveUnlogged);
  const loggedPct = Math.round((liveLogged / activeDenominator) * 100);

  const shiftLine = useMemo(() => {
    const parts: string[] = [];
    parts.push(shift?.name || weekdayShiftLabel());
    if (department) parts.push(department);
    const start = formatShiftTime(shift?.startTime ?? null);
    const end = formatShiftTime(shift?.endTime ?? null);
    if (start && end) parts.push(`${start} – ${end}`);
    return parts.join(" · ");
  }, [shift, department]);

  const projectRows = useMemo(() => {
    const byId = new Map(projectSeconds.map((p) => [p.projectId, p]));
    const rows: ProjectSeconds[] = projects.map((p) => {
      const hit = byId.get(p.id);
      return { projectId: p.id, name: p.name, seconds: hit?.seconds ?? 0 };
    });
    const unassigned = byId.get(null);
    rows.push({
      projectId: null,
      name: "Unassigned",
      seconds: unassigned?.seconds ?? 0,
    });
    return rows;
  }, [projects, projectSeconds]);

  const maxProjectSec = Math.max(1, ...projectRows.map((r) => r.seconds));

  async function runAction(
    action: "break" | "pause" | "resume" | "clock_out" | "clock_in" | "set_project",
    nextProjectId?: string | null,
  ) {
    setLoading(true);
    const selected = projects.find((p) => p.id === nextProjectId);
    const res = await fetch("/api/attendance/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        projectId: action === "set_project" ? (nextProjectId ?? null) : projectId,
        project: action === "set_project" ? (selected?.name ?? null) : projectName,
      }),
    });
    const data = (await res.json()) as {
      status: AttendanceStatus;
      project: string | null;
      projectId?: string | null;
      startedAt?: string;
    };
    if (res.ok) {
      setStatus(data.status);
      setProjectName(data.project ?? null);
      setProjectId(data.projectId ?? (action === "set_project" ? (nextProjectId ?? null) : projectId));
      if (action === "clock_in") {
        setBaseWorked(0);
        setElapsed(0);
        setServerAt(Date.now());
      }
      if (action === "clock_out") setServerAt(null);
    }
    setLoading(false);
    void refresh();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Dashboard"
      profile={{ name: displayName, role: department || roleLabel }}
      groups={employeeNav("dashboard")}
      role="employee"
      actions={
        captureOn ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--line)] bg-[color:var(--panel-2)] px-3 py-1.5 text-xs text-[color:var(--muted)]">
            <span className="h-2 w-2 rounded-full bg-[color:var(--green)] shadow-[0_0_8px_rgba(52,211,153,.55)]" />
            Capture on · visible to you
          </span>
        ) : null
      }
    >
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title display">
            {greeting}, {displayName.split(" ")[0] || displayName}
          </h1>
          <p className="page-subtitle mt-1">{shiftLine}</p>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(220px,0.75fr)]">
        <section className="panel relative overflow-hidden p-5 sm:p-6">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              background:
                "radial-gradient(900px 280px at 10% 0%, rgba(255,105,52,.12), transparent 55%), radial-gradient(700px 220px at 90% 100%, rgba(255,173,82,.08), transparent 50%)",
            }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {clockedIn ? (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <StatusBadge status={statusForBadge} label={status === "working" ? "Working" : undefined} />
                  {status === "working" && projectName ? (
                    <span className="text-sm text-[color:var(--muted)]">{projectName}</span>
                  ) : null}
                </div>
              ) : (
                <p className="mb-3 text-sm text-[color:var(--muted)]">Not clocked in — start from web or desktop tracker</p>
              )}

              <p className="font-mono text-5xl font-semibold tracking-tight tabular sm:text-[4.25rem] sm:leading-none">
                {clock.main}
                <span className="text-4xl text-[color:var(--muted)] sm:text-[3.25rem]">{clock.frac}</span>
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {!clockedIn ? (
                  <button
                    disabled={loading}
                    onClick={() => runAction("clock_in")}
                    className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <IconClockIn />
                    Clock in
                  </button>
                ) : onBreak ? (
                  <button
                    disabled={loading}
                    onClick={() => runAction("resume")}
                    className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <IconPlay />
                    Resume
                  </button>
                ) : (
                  <>
                    <button
                      disabled={loading}
                      onClick={() => runAction("pause")}
                      className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      <IconPause />
                      Pause
                    </button>
                    <button
                      disabled={loading}
                      onClick={() => runAction("break")}
                      className="btn-ghost inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      <IconCoffee />
                      Take a break
                    </button>
                  </>
                )}
                {clockedIn ? (
                  <button
                    disabled={loading}
                    onClick={() => runAction("clock_out")}
                    className="btn-ghost inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <IconStop />
                    Clock out
                  </button>
                ) : null}
                {clockInAt ? (
                  <span className="ml-1 text-xs text-[color:var(--muted)]">
                    Clocked in at {formatClockTime(clockInAt)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="panel grid place-items-center p-5">
          <GoalRing
            pct={goalPct}
            doneLabel={goalDone}
            totalLabel={goalTotal}
            remainLabel={remainLabel}
            shiftEnd={formatShiftTime(shift?.endTime ?? null)}
          />
        </section>
      </div>

      <section className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Logged to projects"
          value={formatHms(liveLogged, false).label}
          note={activeDenominator > 0 ? `${loggedPct}% of working time` : "Time on a selected project"}
          tip={METRIC_TIPS["Logged to projects"]}
        />
        <Stat
          title="Unlogged"
          value={formatHms(liveUnlogged, false).label}
          note="Assign a project to review"
          accent={!projectId && clockedIn}
          tip={METRIC_TIPS.Unlogged}
        />
        <Stat
          title="Breaks"
          value={formatHms(breakSeconds, false).compact}
          note={
            breakCount.manual + breakCount.auto > 0
              ? `${breakCount.manual + breakCount.auto} breaks · ${breakCount.auto} automatic`
              : "Manual and automatic"
          }
          tip={METRIC_TIPS.Breaks}
        />
        <Stat
          title="Interaction coverage"
          value={`${interactionPct}%`}
          note="Signal only, not a performance score"
          tip={METRIC_TIPS["Interaction coverage"]}
        />
      </section>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Assigned projects</h2>
            <button
              type="button"
              className="text-xs text-[color:var(--pulse)] hover:underline"
              onClick={() => setShowProjectSwitch((v) => !v)}
              disabled={!clockedIn}
            >
              {showProjectSwitch ? "Hide" : "+ Switch"}
            </button>
          </div>
          <div className="space-y-3">
            {projectRows.map((row) => {
              const pct = Math.round((row.seconds / maxProjectSec) * 100);
              const active = row.projectId ? projectId === row.projectId : !projectId;
              return (
                <MotionRow
                  key={row.projectId ?? "unassigned"}
                  active={active}
                  disabled={!clockedIn || loading}
                  onClick={() => {
                    if (!clockedIn) return;
                    runAction("set_project", row.projectId);
                  }}
                >
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={row.projectId ? "" : "text-[color:var(--muted)]"}>
                      {row.name}
                    </span>
                    <span className="shrink-0 tabular text-[color:var(--muted)]">
                      {formatHms(row.seconds, false).label}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        row.projectId
                          ? "bg-gradient-to-r from-[color:var(--pulse)] to-[color:var(--amber)]"
                          : "bg-[color:var(--border-soft)]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </MotionRow>
              );
            })}
          </div>
          {showProjectSwitch && clockedIn ? (
            <div className="mt-4 space-y-2 border-t border-[color:var(--line)] pt-4">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={loading}
                  onClick={() => runAction("set_project", p.id)}
                  onDoubleClick={() => {
                    if (projectId === p.id) void runAction("set_project", null);
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition disabled:opacity-50 ${
                    projectId === p.id
                      ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10"
                      : "border-[color:var(--line)] hover:border-white/20"
                  }`}
                >
                  {p.name}
                </button>
              ))}
              <button
                type="button"
                disabled={loading}
                onClick={() => runAction("set_project", null)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-50 ${
                  !projectId
                    ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-[color:var(--pulse)]"
                    : "border-[color:var(--line)] text-[color:var(--muted)]"
                }`}
              >
                Clear project · unlogged time
              </button>
            </div>
          ) : null}
        </section>

        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Today&apos;s timeline</h2>
          </div>
          <DayTimeline
            segments={timeline}
            shiftStart={shift?.startTime}
            shiftEnd={shift?.endTime}
            clockInAt={clockInAt}
            workedSeconds={elapsed}
            breakSeconds={breakSeconds}
            goalSeconds={goalSeconds}
          />
          {breaks.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t border-[color:var(--line)] pt-4">
              {breaks.map((b) => (
                <li key={`${b.startedAt}-${b.kind}`} className="flex justify-between text-sm">
                  <span className="text-[color:var(--muted)]">
                    {b.label} · {formatClockTime(b.startedAt)}
                  </span>
                  <span className="tabular">{formatHms(b.seconds, false).compact}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/dashboard/timesheet" className="section-link">
              Timesheet
            </Link>
            <Link href="/dashboard/captures" className="section-link">
              My captures
            </Link>
            <Link href="/download" className="section-link">
              Download tracker
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)]">
        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Recent captures</h2>
            <Link href="/dashboard/captures" className="section-link text-xs">
              Open gallery
            </Link>
          </div>
          {captures.length === 0 ? (
            <p className="text-sm text-[color:var(--muted)]">
              {captureOn
                ? "No captures today yet — desktop tracker uploads appear here."
                : "Screenshots are off for your organization."}
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {captures.map((shot) => (
                <CaptureThumb key={shot.id} shot={shot} />
              ))}
            </div>
          )}
        </section>

        {weekly.length > 0 ? (
          <section className="panel p-5">
            <div className="section-head">
              <h2 className="section-title">Weekly activity</h2>
              <span className="text-xs text-[color:var(--muted)]">Hours worked</span>
            </div>
            <WeeklyBars days={weekly} goalSeconds={goalSeconds} />
          </section>
        ) : null}
      </div>
    </DashboardShell>
  );
}

function MotionRow({
  children,
  active,
  disabled,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-default disabled:opacity-70 ${
        active
          ? "border-[color:var(--pulse)]/50 bg-[color:var(--pulse)]/[0.06]"
          : "border-transparent hover:border-[color:var(--line)] hover:bg-white/[0.02]"
      }`}
    >
      {children}
    </button>
  );
}

function DayTimeline({
  segments,
  shiftStart,
  shiftEnd,
  clockInAt,
  workedSeconds,
  breakSeconds,
  goalSeconds,
}: {
  segments: TimelineSeg[];
  shiftStart?: string | null;
  shiftEnd?: string | null;
  clockInAt?: string | null;
  workedSeconds: number;
  breakSeconds: number;
  goalSeconds: number;
}) {
  const bars = useMemo(() => {
    if (segments.length > 0) {
      const times = segments.flatMap((seg) => [new Date(seg.start).getTime(), new Date(seg.end).getTime()]);
      const start = Math.min(...times);
      const end = Math.max(...times, start + Math.max(1, goalSeconds) * 1000);
      const span = Math.max(1, end - start);
      return segments.map((seg, i) => {
        const a = new Date(seg.start).getTime();
        const b = new Date(seg.end).getTime();
        const left = ((Math.max(a, start) - start) / span) * 100;
        const width = ((Math.min(b, end) - Math.max(a, start)) / span) * 100;
        const tone =
          seg.kind === "break"
            ? "bg-[color:var(--amber)]/80"
            : seg.kind === "unlogged"
              ? "bg-zinc-500/70"
              : "bg-gradient-to-r from-[color:var(--pulse)] to-[color:var(--amber)]";
        return { i, left: Math.max(0, left), width: Math.max(0.5, width), tone };
      });
    }
    const goal = Math.max(1, goalSeconds);
    return [
      {
        i: 0,
        left: 0,
        width: Math.min(100, (workedSeconds / goal) * 100),
        tone: "bg-gradient-to-r from-[color:var(--pulse)] to-[color:var(--amber)]",
      },
      {
        i: 1,
        left: Math.min(99, (workedSeconds / goal) * 100),
        width: Math.min(30, (breakSeconds / goal) * 100),
        tone: "bg-[color:var(--amber)]/80",
      },
    ];
  }, [segments, workedSeconds, breakSeconds, goalSeconds, shiftStart, shiftEnd, clockInAt]);

  return (
    <div>
      <div className="relative h-8 overflow-hidden rounded-lg bg-black/30 ring-1 ring-white/[0.06]">
        {bars.map((b) => (
          <div
            key={b.i}
            className={`absolute top-1 bottom-1 rounded-sm ${b.tone}`}
            style={{ left: `${b.left}%`, width: `${b.width}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] tabular text-[color:var(--muted)]">
        <span>{formatClockTime(clockInAt) || formatShiftTime(shiftStart) || "—"}</span>
        <span>{formatShiftTime(shiftEnd) || "—"}</span>
      </div>
      <p className="mt-2 text-xs text-[color:var(--muted)]">Work · Break · Unlogged</p>
    </div>
  );
}

function WeeklyBars({ days, goalSeconds }: { days: WeeklyDay[]; goalSeconds: number }) {
  const max = Math.max(goalSeconds, ...days.map((d) => d.netWorkSeconds), 1);
  return (
    <div className="flex items-end justify-between gap-1.5 pt-2" style={{ minHeight: 120 }}>
      {days.map((d) => {
        const h = Math.max(4, Math.round((d.netWorkSeconds / max) * 100));
        return (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-24 w-full items-end justify-center">
              <div
                className={`w-full max-w-[28px] rounded-t-md transition-all ${
                  d.isToday
                    ? "bg-gradient-to-t from-[color:var(--pulse)] to-[color:var(--amber)]"
                    : d.netWorkSeconds > 0
                      ? "bg-white/15"
                      : "bg-white/[0.04]"
                }`}
                style={{ height: `${h}%` }}
                title={formatHms(d.netWorkSeconds, false).label}
              />
            </div>
            <span
              className={`text-[10px] uppercase tracking-wide ${d.isToday ? "text-[color:var(--pulse)]" : "text-[color:var(--muted)]"}`}
            >
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CaptureThumb({ shot }: { shot: Shot }) {
  const skipped = shot.captureStatus === "skipped";
  const url = shot.signedUrl || shot.url;
  return (
    <Link
      href="/dashboard/captures"
      className="relative shrink-0 overflow-hidden rounded-lg border border-[color:var(--line)] bg-black/40"
      style={{ width: 108, height: 68 }}
    >
      {skipped || !url ? (
        <div className="grid h-full place-items-center bg-gradient-to-br from-zinc-900 to-black px-2 text-center text-[10px] leading-tight text-[color:var(--muted)]">
          Skipped
          {shot.skipReason ? ` · ${shot.skipReason.replace(/_/g, " ")}` : ""}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      )}
      <span className="absolute bottom-0 left-0 right-0 bg-black/65 px-1.5 py-0.5 text-[9px] tabular text-white/80">
        {formatClockTime(shot.capturedAt)}
      </span>
    </Link>
  );
}

function Stat({
  title,
  value,
  note,
  accent,
  tip,
}: {
  title: string;
  value: string;
  note: string;
  accent?: boolean;
  tip?: string;
}) {
  return (
    <article className="panel kpi p-4">
      <p className="inline-flex items-center gap-1.5 text-xs text-[color:var(--muted)]">
        {title}
        {tip ? (
          <span
            title={tip}
            className="inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-[color:var(--line)] text-[10px]"
          >
            ?
          </span>
        ) : null}
      </p>
      <p className={`mt-2 text-3xl font-semibold tabular tracking-tight ${accent ? "text-[color:var(--pulse)]" : ""}`}>
        {value}
      </p>
      <p className="mt-2 text-xs text-[color:var(--muted)]">{note}</p>
    </article>
  );
}

function GoalRing({
  pct,
  doneLabel,
  totalLabel,
  remainLabel,
  shiftEnd,
}: {
  pct: number;
  doneLabel: string;
  totalLabel: string;
  remainLabel: string;
  shiftEnd: string | null;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="relative grid place-items-center py-2">
      <svg width="168" height="168" viewBox="0 0 100 100" aria-label={`${pct}% of shift goal`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#2a2a2a" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#goalGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
        />
        <defs>
          <linearGradient id="goalGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--pulse)" />
            <stop offset="100%" stopColor="var(--amber)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute max-w-[120px] text-center">
        <p className="text-2xl font-semibold tabular">{pct}%</p>
        <p className="text-[11px] text-[color:var(--muted)]">of shift goal</p>
        <p className="mt-2 text-xs leading-snug text-[color:var(--muted)]">
          Today&apos;s goal: <span className="text-[color:var(--ink)]">{doneLabel}</span> / {totalLabel}
        </p>
        {shiftEnd ? (
          <p className="mt-1 text-[10px] text-[color:var(--muted)]">
            {remainLabel} left · pace for {shiftEnd}
          </p>
        ) : (
          <p className="mt-1 text-[10px] text-[color:var(--muted)]">{remainLabel} left</p>
        )}
      </div>
    </div>
  );
}

function IconPause() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}
function IconPlay() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}
function IconCoffee() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
    </svg>
  );
}
function IconStop() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}
function IconClockIn() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}