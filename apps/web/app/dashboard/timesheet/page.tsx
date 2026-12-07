"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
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
      <div className="mb-6">
        <h1 className="page-title">Timesheet</h1>
        <p className="page-subtitle">
          Day-level attendance from verified sessions. Open the desktop tracker for the richest capture signal.
        </p>
      </div>
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <section className="panel overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title="No timesheet rows yet"
            description="Clock in from the tracker to start logging sessions for this account."
            actionHref="/dashboard"
            actionLabel="Go to dashboard"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Ended</th>
                  <th>Duration</th>
                  <th>Project</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const liveStatus = r.status || r.state || "";
                  return (
                    <tr key={r.id}>
                      <td>{new Date(r.started_at).toLocaleString()}</td>
                      <td>{r.ended_at ? new Date(r.ended_at).toLocaleString() : "Open"}</td>
                      <td className="tabular">{fmtDuration(r.started_at, r.ended_at)}</td>
                      <td>{r.projectName || "Unassigned"}</td>
                      <td>
                        {liveStatus ? (
                          <StatusBadge status={liveStatus} />
                        ) : (
                          <span className="text-[color:var(--muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}