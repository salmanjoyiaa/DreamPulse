"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { PulseTrace } from "../_components/pulse-trace";
import { employeeNav } from "../_lib/nav-groups";

type AttendanceStatus = "working" | "manual_break" | "clocked_out";

type ProjectRow = { id: string; name: string };

type LivePayload = {
  status?: AttendanceStatus;
  projectId?: string | null;
  projectName?: string | null;
  startedAt?: string | null;
  workedSeconds?: number;
  breakSeconds?: number;
  goalSeconds?: number;
  interactionPct?: number;
};

function formatHms(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return {
    main: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    frac: `:${String(sec).padStart(2, "0")}`,
    label: `${h}h ${String(m).padStart(2, "0")}m`,
  };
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
  const [roleLabel, setRoleLabel] = useState("Employee");
  const [greeting, setGreeting] = useState("Hello");
  const [elapsed, setElapsed] = useState(0);
  const [workedSeconds, setWorkedSeconds] = useState(0);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [goalSeconds, setGoalSeconds] = useState(7.5 * 3600);
  const [interactionPct, setInteractionPct] = useState(0);
  const [sessionStartedAt, setSessionStartedAt] = useState<string | null>(null);

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    void refresh();
    const id = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (status === "clocked_out" || !sessionStartedAt) {
      return;
    }
    const tick = () => {
      const base = workedSeconds;
      if (status === "working") {
        const started = new Date(sessionStartedAt).getTime();
        const delta = Math.max(0, Math.floor((Date.now() - started) / 1000));
        setElapsed(base + delta);
      } else {
        setElapsed(base);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [status, sessionStartedAt, workedSeconds]);

  async function refresh() {
    try {
      const [meRes, projRes, liveRes] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/me/projects"),
        fetch("/api/me/attendance"),
      ]);
      if (meRes.ok) {
        const data = await meRes.json();
        setDisplayName(data.profile?.full_name || data.user?.email || "there");
        setRoleLabel(data.role || "Employee");
      }
      if (projRes.ok) {
        const data = await projRes.json();
        setProjects(data.projects || data.items || []);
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
    if (typeof live.workedSeconds === "number") setWorkedSeconds(live.workedSeconds);
    if (typeof live.breakSeconds === "number") setBreakSeconds(live.breakSeconds);
    if (typeof live.goalSeconds === "number" && live.goalSeconds > 0) setGoalSeconds(live.goalSeconds);
    if (typeof live.interactionPct === "number") setInteractionPct(live.interactionPct);
    setSessionStartedAt(live.startedAt ?? null);
    if (live.status === "clocked_out") setElapsed(live.workedSeconds || 0);
  }

  const statusLabel = useMemo(() => {
    if (status === "working") return projectName ? `Working · ${projectName}` : "Working · Unassigned";
    if (status === "manual_break") return "On break";
    return "Clocked out";
  }, [status, projectName]);

  const onBreak = status === "manual_break";
  const statusTone =
    status === "manual_break"
      ? "border-[color:var(--red)]/40 text-[color:var(--red)]"
      : status === "clocked_out"
        ? "border-white/15 text-[color:var(--muted)]"
        : "border-[color:var(--green)]/40 text-[color:var(--green)]";

  const clock = formatHms(elapsed);
  const goalPct = Math.min(100, Math.round((elapsed / goalSeconds) * 100));
  const goalLabel = `${formatHms(elapsed).label} / ${formatHms(goalSeconds).label}`;

  async function runAction(
    action: "break" | "resume" | "clock_out" | "clock_in" | "set_project",
    nextProjectId?: string | null,
  ) {
    setLoading(true);
    const selected = projects.find((p) => p.id === nextProjectId);
    const res = await fetch("/api/attendance/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        projectId: action === "set_project" ? nextProjectId ?? null : projectId,
        project: action === "set_project" ? selected?.name ?? null : projectName,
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
      setProjectId(data.projectId ?? (action === "set_project" ? nextProjectId ?? null : projectId));
      if (data.startedAt) setSessionStartedAt(data.startedAt);
      if (action === "clock_in") {
        setWorkedSeconds(0);
        setElapsed(0);
        setSessionStartedAt(data.startedAt || new Date().toISOString());
      }
      if (action === "clock_out") {
        setSessionStartedAt(null);
      }
    }
    setLoading(false);
    void refresh();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Dashboard"
      profile={{ name: displayName, role: roleLabel }}
      groups={employeeNav("dashboard")}
      role="employee"
      actions={
        <div className="flex items-center gap-3">
          <Link href="/download" className="btn-ghost text-sm">
            Download tracker
          </Link>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1.5fr_0.8fr]">
        <section className="panel p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {greeting}, {displayName}
              </h1>
              <p className="mt-1 text-sm text-[color:var(--muted)]">Your attendance dashboard · clock in from web or desktop</p>
              <p className={`mt-4 inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs ${statusTone}`}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    status === "manual_break"
                      ? "bg-[color:var(--red)]"
                      : status === "working"
                        ? "bg-[color:var(--green)]"
                        : "bg-[color:var(--muted)]"
                  }`}
                />
                {statusLabel}
              </p>
              <p className="mt-4 font-mono text-6xl font-semibold tracking-tight tabular">
                {clock.main}
                <span className="text-4xl text-[color:var(--muted)]">{clock.frac}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {status === "clocked_out" ? (
                  <button
                    disabled={loading}
                    onClick={() => runAction("clock_in")}
                    className="btn-primary disabled:opacity-50"
                  >
                    Clock in
                  </button>
                ) : (
                  <>
                    <button
                      disabled={loading}
                      onClick={() => runAction(onBreak ? "resume" : "break")}
                      className={onBreak ? "btn-primary disabled:opacity-50" : "btn-ghost disabled:opacity-50"}
                      style={
                        onBreak
                          ? undefined
                          : { borderColor: "rgba(248,113,113,.55)", color: "var(--red)" }
                      }
                    >
                      {onBreak ? "Resume" : "Take a break"}
                    </button>
                    <button
                      disabled={loading}
                      onClick={() => runAction("clock_out")}
                      className="btn-ghost disabled:opacity-50"
                    >
                      Clock out
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
        <section className="panel grid place-items-center p-5">
          <GoalRing pct={goalPct} label={goalLabel} />
        </section>
      </div>

      <section className="mt-4 grid gap-3 md:grid-cols-4">
        <Stat
          title="Logged to projects"
          value={formatHms(projectId ? elapsed : 0).label}
          note="Time on a selected project"
          tip={METRIC_TIPS["Logged to projects"]}
        />
        <Stat
          title="Unlogged"
          value={formatHms(projectId ? 0 : elapsed).label}
          note="Assign a project to review"
          accent={!projectId && status !== "clocked_out"}
          tip={METRIC_TIPS.Unlogged}
        />
        <Stat
          title="Breaks"
          value={formatHms(breakSeconds).label}
          note="Manual and automatic"
          tip={METRIC_TIPS.Breaks}
        />
        <Stat
          title="Interaction coverage"
          value={`${interactionPct}%`}
          note="Signal only, not a performance score"
          tip={METRIC_TIPS["Interaction coverage"]}
        />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Assigned projects</h2>
            <span className="text-xs text-[color:var(--muted)]">Click to select · double-click to clear</span>
          </div>
          {projects.length === 0 ? (
            <p className="text-sm text-[color:var(--muted)]">No projects assigned yet.</p>
          ) : (
            projects.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={status === "clocked_out" || loading}
                onClick={() => runAction("set_project", p.id)}
                onDoubleClick={() => {
                  if (projectId === p.id) void runAction("set_project", null);
                }}
                className={`mb-3 w-full rounded-lg border px-3 py-2 text-left transition disabled:opacity-50 ${
                  projectId === p.id
                    ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10"
                    : "border-[color:var(--line)] hover:border-white/20"
                }`}
              >
                <div className="flex justify-between text-sm">
                  <span>{p.name}</span>
                </div>
              </button>
            ))
          )}
          <button
            type="button"
            disabled={status === "clocked_out" || loading}
            onClick={() => runAction("set_project", null)}
            className={`w-full rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-50 ${
              !projectId
                ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-[color:var(--pulse)]"
                : "border-[color:var(--line)] text-[color:var(--muted)]"
            }`}
          >
            Unassigned · counts as unlogged time
          </button>
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Today&apos;s timeline</h2>
          <PulseTrace />
          <div className="mt-3 flex h-3 overflow-hidden rounded">
            <div className="bg-[color:var(--pulse)]" style={{ width: `${Math.min(100, goalPct)}%` }} />
            <div className="bg-[color:var(--red)]" style={{ width: `${Math.min(20, Math.round((breakSeconds / goalSeconds) * 100))}%` }} />
            <div className="bg-zinc-700 flex-1" />
          </div>
          <p className="mt-2 text-xs text-[color:var(--muted)]">Work · Break · Remaining</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/dashboard/timesheet" className="btn-ghost text-sm">
              Timesheet
            </Link>
            <Link href="/dashboard/leave" className="btn-ghost text-sm">
              Leave
            </Link>
            <Link href="/dashboard/captures" className="btn-ghost text-sm">
              My captures
            </Link>
            <Link href="/download" className="btn-ghost text-sm">
              Download tracker
            </Link>
          </div>
        </section>
      </div>
    </DashboardShell>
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
      <p className={`mt-2 text-3xl font-semibold tabular ${accent ? "text-[color:var(--pulse)]" : ""}`}>{value}</p>
      <p className="mt-2 text-xs text-[color:var(--muted)]">{note}</p>
    </article>
  );
}

function GoalRing({ pct, label }: { pct: number; label: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="relative grid place-items-center">
      <svg width="160" height="160" viewBox="0 0 100 100" aria-label={`${pct}% of shift goal`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#2a2a2a" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--pulse)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
        >
          <animate attributeName="stroke-dashoffset" from={c} to={offset} dur="0.9s" fill="freeze" />
        </circle>
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-semibold tabular">{pct}%</p>
        <p className="text-xs text-[color:var(--muted)]">of shift goal</p>
        <p className="mt-1 text-xs tabular">{label}</p>
      </div>
    </div>
  );
}
