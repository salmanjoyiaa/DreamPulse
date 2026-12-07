"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { managerNav } from "../../_lib/nav-groups";

type Row = {
  membershipId: string;
  fullName?: string;
  liveStatus?: string;
  shiftName?: string | null;
  late?: boolean;
  absent?: boolean;
  firstClockIn?: string | null;
};

export default function ManagerAttendancePage() {
  const [day, setDay] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDay(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!day) return;
    void (async () => {
      const res = await fetch(`/api/admin/attendance?day=${day}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load attendance");
        return;
      }
      setRows(data.rows || []);
      setError(null);
    })();
  }, [day]);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Team"
      breadcrumb="Manager / Attendance"
      planBadge="Manager"
      profile={{ name: "Manager", role: "Manager" }}
      groups={managerNav("attendance")}
      role="manager"
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Attendance</h1>
        <p className="page-subtitle">Daily roster and clock-in times for people you manage.</p>
      </div>

      <div className="mb-4 flex items-center gap-3">
        <label className="text-sm text-[color:var(--muted)]">Day</label>
        <input
          type="date"
          className="dp-input w-auto"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>

      <section className="panel overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Status</th>
                  <th>Clock in</th>
                  <th>Shift</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.membershipId}>
                    <td className="font-medium">{r.fullName}</td>
                    <td>
                      {r.liveStatus ? <StatusBadge status={r.liveStatus} /> : "—"}
                    </td>
                    <td className="tabular">
                      {r.firstClockIn ? new Date(r.firstClockIn).toLocaleTimeString() : "—"}
                    </td>
                    <td>{r.shiftName || "—"}</td>
                    <td className="text-[color:var(--muted)]">
                      {r.late ? "Late " : ""}
                      {r.absent ? "Absent" : ""}
                      {!r.late && !r.absent ? "—" : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No scoped attendance rows" description="No attendance records for this day in your scope." />
        )}
      </section>
    </DashboardShell>
  );
}