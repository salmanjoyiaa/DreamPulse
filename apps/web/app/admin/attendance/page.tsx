"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Row = {
  membershipId: string;
  fullName?: string;
  name?: string;
  liveStatus?: string;
  status?: string;
  workedSeconds?: number;
  breakSeconds?: number;
  late?: boolean;
  absent?: boolean;
  shiftName?: string;
};

function fmt(seconds = 0) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export default function AdminAttendancePage() {
  const [day, setDay] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load(d: string) {
    const res = await fetch(`/api/admin/attendance?day=${d}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load attendance");
      return;
    }
    setRows(data.rows || data.items || []);
    setError(null);
  }

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setDay(today);
  }, []);

  useEffect(() => {
    if (!day) return;
    void load(day);
  }, [day]);

  function exportCsv() {
    const header = "Name,Status,Worked,Break,Shift,Late,Absent\n";
    const body = rows
      .map((r) =>
        [
          r.fullName || r.name || "",
          r.liveStatus || r.status || "",
          fmt(r.workedSeconds),
          fmt(r.breakSeconds),
          r.shiftName || "",
          r.late ? "yes" : "no",
          r.absent ? "yes" : "no",
        ]
          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${day}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Operations / Attendance"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("attendance")}
      actions={
        <button type="button" className="btn-ghost text-sm" onClick={exportCsv}>
          Export CSV
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="mb-4 flex items-center gap-3">
        <label className="text-sm text-[color:var(--muted)]">Day</label>
        <input
          type="date"
          className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>
      <section className="panel overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Member</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Worked</th>
              <th className="px-5 py-3 font-medium">Break</th>
              <th className="px-5 py-3 font-medium">Shift</th>
              <th className="px-5 py-3 font-medium">Flags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.membershipId} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">{r.fullName || r.name}</td>
                <td className="px-5 py-3 capitalize">{r.liveStatus || r.status || "—"}</td>
                <td className="px-5 py-3 tabular">{fmt(r.workedSeconds)}</td>
                <td className="px-5 py-3 tabular">{fmt(r.breakSeconds)}</td>
                <td className="px-5 py-3">{r.shiftName || "—"}</td>
                <td className="px-5 py-3 text-[color:var(--muted)]">
                  {r.late ? "Late " : ""}
                  {r.absent ? "Absent" : ""}
                  {!r.late && !r.absent ? "—" : null}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-[color:var(--muted)]">
                  No attendance rows for this day.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
