"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { PulseTrace } from "../_components/pulse-trace";
import { employeeNav } from "../_lib/nav-groups";

type AttendanceStatus = "working" | "manual_break" | "clocked_out";

const PROJECTS = [
  ["Guest messaging", 72],
  ["Check-in operations", 41],
  ["Owner reporting", 28],
  ["Channel manager sync", 18],
] as const;

const METRIC_TIPS: Record<string, string> = {
  "Logged to projects": "Time counted while a project is selected.",
  Unlogged: "Time while clocked in with no project selected (Unassigned).",
  Breaks: "Manual and auto-idle breaks. Auto-breaks resume when you return; manual breaks need Resume.",
  "Interaction coverage": "Signal that you were active at the keyboard/mouse — not a performance score.",
};

export default function EmployeeDashboardPage() {
  const [status, setStatus] = useState<AttendanceStatus>("working");
  const [project, setProject] = useState<string | null>("Guest messaging");
  const [loading, setLoading] = useState(false);
  const [displayName, setDisplayName] = useState("there");
  const [roleLabel, setRoleLabel] = useState("Employee");

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/me");
        const data = await res.json();
        if (!res.ok) return;
        setDisplayName(data.profile?.full_name || data.user?.email || "there");
        setRoleLabel(data.role || "Employee");
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const statusLabel = useMemo(() => {
    if (status === "working") return project ? `Working · ${project}` : "Working · Unassigned";
    if (status === "manual_break") return "On break";
    return "Clocked out";
  }, [status, project]);

  const onBreak = status === "manual_break";
  const statusTone =
    status === "manual_break"
      ? "border-[color:var(--red)]/40 text-[color:var(--red)]"
      : status === "clocked_out"
        ? "border-white/15 text-[color:var(--muted)]"
        : "border-[color:var(--green)]/40 text-[color:var(--green)]";

  async function runAction(
    action: "break" | "resume" | "clock_out" | "clock_in" | "set_project",
    nextProject?: string | null,
  ) {
    setLoading(true);
    const res = await fetch("/api/attendance/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        project: action === "set_project" ? nextProject : project,
      }),
    });
    const data = (await res.json()) as { status: AttendanceStatus; project: string | null };
    setStatus(data.status);
    setProject(data.project ?? null);
    setLoading(false);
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
                {new Date().getHours() < 12
                  ? "Good morning"
                  : new Date().getHours() < 18
                    ? "Good afternoon"
                    : "Good evening"}
                , {displayName}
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
                04:37<span className="text-4xl text-[color:var(--muted)]">:12</span>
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
          <GoalRing pct={76} label="5h 42m / 7h 30m" />
        </section>
      </div>

      <section className="mt-4 grid gap-3 md:grid-cols-4">
        <Stat title="Logged to projects" value="4h 54m" note="Time on a selected project" tip={METRIC_TIPS["Logged to projects"]} />
        <Stat title="Unlogged" value={project ? "0h 48m" : "1h 12m"} note="Assign a project to review" accent tip={METRIC_TIPS.Unlogged} />
        <Stat title="Breaks" value="38m" note="2 breaks · 1 automatic" tip={METRIC_TIPS.Breaks} />
        <Stat title="Interaction coverage" value="92%" note="Signal only, not a performance score" tip={METRIC_TIPS["Interaction coverage"]} />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Assigned projects</h2>
            <span className="text-xs text-[color:var(--muted)]">Click to select · double-click to clear</span>
          </div>
          {PROJECTS.map(([name, pct]) => (
            <button
              key={name}
              type="button"
              disabled={status === "clocked_out" || loading}
              onClick={() => runAction("set_project", name)}
              onDoubleClick={() => {
                if (project === name) void runAction("set_project", null);
              }}
              className={`mb-3 w-full rounded-lg border px-3 py-2 text-left transition disabled:opacity-50 ${
                project === name
                  ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10"
                  : "border-[color:var(--line)] hover:border-white/20"
              }`}
            >
              <div className="mb-1 flex justify-between text-sm">
                <span>{name}</span>
                <span className="text-[color:var(--muted)]">{pct}%</span>
              </div>
              <div className="h-1.5 rounded bg-white/10">
                <div className="h-1.5 rounded bg-[color:var(--pulse)]" style={{ width: `${pct}%` }} />
              </div>
            </button>
          ))}
          <button
            type="button"
            disabled={status === "clocked_out" || loading}
            onClick={() => runAction("set_project", null)}
            className={`w-full rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-50 ${
              !project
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
            <div className="bg-[color:var(--pulse)]" style={{ width: "68%" }} />
            <div className="bg-[color:var(--red)]" style={{ width: "12%" }} />
            <div className="bg-zinc-700" style={{ width: "20%" }} />
          </div>
          <p className="mt-2 text-xs text-[color:var(--muted)]">Work · Break · Idle</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between"><span>Manual break · 11:30</span><span>18m</span></li>
            <li className="flex justify-between"><span>Auto idle break · 13:42</span><span>15m</span></li>
            <li className="flex justify-between"><span>Manual break · 15:10</span><span>5m</span></li>
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Weekly activity</h2>
          </div>
          <div className="flex h-36 items-end gap-2">
            {[
              ["Mon", 62],
              ["Tue", 74],
              ["Wed", 58],
              ["Thu", 80],
              ["Fri", 76],
              ["Sat", 40],
              ["Sun", 10],
            ].map(([day, h], idx) => (
              <div key={String(day)} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className={`w-full rounded-t ${idx === 4 ? "bg-[color:var(--pulse)]" : "bg-zinc-700"}`}
                  style={{ height: `${h}%` }}
                />
                <span className="text-[10px] text-[color:var(--muted)]">{day}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Quick links</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/timesheet" className="btn-ghost text-sm">Timesheet</Link>
            <Link href="/dashboard/projects" className="btn-ghost text-sm">Projects</Link>
            <Link href="/download" className="btn-ghost text-sm">Download tracker</Link>
            <Link href="/chat" className="btn-ghost text-sm">Ask DreamPulse</Link>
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
