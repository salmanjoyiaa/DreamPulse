"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="mb-4">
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
              <th className="px-5 py-3 font-medium">Clock in</th>
              <th className="px-5 py-3 font-medium">Shift</th>
              <th className="px-5 py-3 font-medium">Flags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.membershipId} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">{r.fullName}</td>
                <td className="px-5 py-3 capitalize">{r.liveStatus || "—"}</td>
                <td className="px-5 py-3">
                  {r.firstClockIn ? new Date(r.firstClockIn).toLocaleTimeString() : "—"}
                </td>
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
                <td colSpan={5} className="px-5 py-8 text-[color:var(--muted)]">
                  No scoped attendance rows.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
