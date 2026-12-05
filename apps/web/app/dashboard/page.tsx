"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { PulseTrace } from "../_components/pulse-trace";

type AttendanceStatus = "working" | "manual_break" | "clocked_out";

export default function EmployeeDashboardPage() {
  const [status, setStatus] = useState<AttendanceStatus>("working");
  const [project, setProject] = useState("Guest messaging");
  const [loading, setLoading] = useState(false);

  const statusLabel = useMemo(() => {
    if (status === "working") return "Working";
    if (status === "manual_break") return "On break";
    return "Clocked out";
  }, [status]);

  async function runAction(action: "pause" | "resume" | "clock_out") {
    setLoading(true);
    const res = await fetch("/api/attendance/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, project }),
    });
    const data = (await res.json()) as { status: AttendanceStatus };
    setStatus(data.status);
    setLoading(false);
  }

  return (
    <DashboardShell
      brand="DreamPulse by Dream Stays"
      workspace="Dream Stays"
      breadcrumb="My work / Dashboard"
      profile={{ name: "Daniel Reyes", role: "Guest support" }}
      groups={[
        {
          title: "My work",
          items: [
            { href: "/dashboard", label: "Dashboard" },
            { href: "/dashboard/timesheet", label: "Timesheet" },
            { href: "/dashboard/projects", label: "Projects" },
            { href: "/dashboard", label: "My captures" },
            { href: "/admin/approvals", label: "Leave" },
          ],
        },
        {
          title: "Desktop",
          items: [{ href: "/download", label: "Download tracker" }],
        },
        {
          title: "Privacy",
          items: [
            { href: "/admin/settings", label: "What is collected" },
            { href: "/admin/settings", label: "Policy & devices" },
          ],
        },
      ]}
      actions={
        <div className="flex items-center gap-3">
          <Link href="/download" className="btn-ghost text-sm">
            Download tracker
          </Link>
          <span className="status-pill text-[color:var(--green)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--green)]" />
            Capture on
          </span>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1.5fr_0.8fr]">
        <section className="panel p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Good afternoon, Daniel</h1>
              <p className="mt-1 text-sm text-[color:var(--muted)]">Saturday shift · Guest support · 09:00 - 17:30</p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[color:var(--green)]/40 px-2.5 py-1 text-xs text-[color:var(--green)]">
                {statusLabel} · {project} · Inbox triage
              </p>
              <p className="mt-4 font-mono text-6xl font-semibold tracking-tight tabular">
                04:37<span className="text-4xl text-[color:var(--muted)]">:12</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button disabled={status !== "working" || loading} onClick={() => runAction("pause")} className="btn-primary disabled:opacity-50">
                  Pause
                </button>
                <button disabled={status === "working" || loading} onClick={() => runAction("resume")} className="btn-ghost disabled:opacity-50">
                  Take a break / Resume
                </button>
                <button disabled={loading} onClick={() => runAction("clock_out")} className="btn-ghost disabled:opacity-50">
                  Clock out
                </button>
              </div>
            </div>
          </div>
        </section>
        <section className="panel grid place-items-center p-5">
          <GoalRing pct={76} label="5h 42m / 7h 30m" />
        </section>
      </div>

      <section className="mt-4 grid gap-3 md:grid-cols-4">
        <Stat title="Logged to projects" value="4h 54m" note="86% of working time" />
        <Stat title="Unlogged" value="0h 48m" note="Assign a project to review" accent />
        <Stat title="Breaks" value="38m" note="2 breaks · 1 automatic" />
        <Stat title="Interaction coverage" value="92%" note="Signal only, not a performance score" />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Assigned projects</h2>
            <button className="btn-ghost text-xs" onClick={() => setProject("Check-in operations")}>+ Switch</button>
          </div>
          {[
            ["Guest messaging", 72],
            ["Check-in operations", 41],
            ["Owner reporting", 28],
            ["Channel manager sync", 18],
          ].map(([name, pct]) => (
            <button
              key={String(name)}
              onClick={() => setProject(String(name))}
              className={`mb-3 w-full rounded-lg border px-3 py-2 text-left transition ${
                project === name ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10" : "border-[color:var(--line)] hover:border-white/20"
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
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Today&apos;s timeline</h2>
          <PulseTrace />
          <div className="mt-3 flex h-3 overflow-hidden rounded">
            <div className="bg-[color:var(--pulse)]" style={{ width: "68%" }} />
            <div className="bg-[color:var(--amber)]" style={{ width: "12%" }} />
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
            <h2 className="text-sm font-medium">Recent captures</h2>
            <button className="btn-ghost text-xs">Open gallery</button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {["14:05", "14:10", "14:15", "14:20", "14:25"].map((slot, idx) => (
              <div key={slot} className="aspect-video rounded-md border border-[color:var(--line)] bg-gradient-to-br from-[#2a211c] to-[#151311] p-2 text-[10px] text-[color:var(--muted)]">
                {idx === 3 ? "Skipped: private window" : slot}
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Weekly activity</h2>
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
      </div>

      <div className="mt-4 flex gap-3">
        <Link href="/dashboard/timesheet" className="btn-ghost text-sm">Timesheet</Link>
        <Link href="/dashboard/projects" className="btn-ghost text-sm">Projects</Link>
        <Link href="/chat" className="btn-ghost text-sm">Ask DreamPulse</Link>
      </div>
    </DashboardShell>
  );
}

function Stat({ title, value, note, accent }: { title: string; value: string; note: string; accent?: boolean }) {
  return (
    <article className="panel kpi p-4">
      <p className="text-xs text-[color:var(--muted)]">{title}</p>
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
