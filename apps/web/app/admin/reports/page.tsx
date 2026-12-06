"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type ReportRow = Record<string, unknown>;

export default function AdminReportsPage() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/reports/attendance");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load report");
        return;
      }
      setRows(data.rows || data.items || data.summary || []);
      setError(null);
    })();
  }, []);

  const keys =
    rows.length > 0
      ? Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== "object")
      : ["member", "activeSeconds", "breakSeconds"];

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Insights / Reports"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("reports")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel overflow-hidden">
        <div className="border-b border-[color:var(--line)] px-5 py-4">
          <h1 className="text-lg font-semibold">Attendance summary</h1>
          <p className="text-sm text-[color:var(--muted)]">Live data from verified sessions</p>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              {keys.map((k) => (
                <th key={k} className="px-5 py-3 font-medium capitalize">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className="border-t border-[color:var(--line)]">
                {keys.map((k) => (
                  <td key={k} className="px-5 py-3">
                    {String(row[k] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={keys.length} className="px-5 py-8 text-[color:var(--muted)]">
                  No report rows yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
