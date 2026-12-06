"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

type SessionRow = {
  id: string;
  started_at: string;
  ended_at?: string | null;
  status?: string;
  state?: string;
  projectName?: string | null;
};

function fmtDuration(start: string, end?: string | null) {
  const ms = (end ? new Date(end).getTime() : Date.now()) - new Date(start).getTime();
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export default function TimesheetPage() {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/me/timesheet");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load timesheet");
        return;
      }
      setRows(data.sessions || data.items || []);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Timesheet"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("timesheet")}
      role="employee"
    >
      <h1 className="mb-2 text-xl font-semibold">Timesheet</h1>
      <p className="mb-6 text-sm text-[color:var(--muted)]">
        Day-level attendance from verified sessions. Open the desktop tracker for the richest capture signal.
      </p>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Started</th>
              <th className="px-5 py-3 font-medium">Ended</th>
              <th className="px-5 py-3 font-medium">Duration</th>
              <th className="px-5 py-3 font-medium">Project</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">{new Date(r.started_at).toLocaleString()}</td>
                <td className="px-5 py-3">
                  {r.ended_at ? new Date(r.ended_at).toLocaleString() : "Open"}
                </td>
                <td className="px-5 py-3 tabular">{fmtDuration(r.started_at, r.ended_at)}</td>
                <td className="px-5 py-3">{r.projectName || "Unassigned"}</td>
                <td className="px-5 py-3 capitalize">{r.status || r.state || "—"}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-[color:var(--muted)]">
                  No timesheet rows yet for this account. Clock in from the tracker to start logging.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
