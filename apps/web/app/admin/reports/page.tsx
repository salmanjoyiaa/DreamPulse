"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";

type Row = {
  membershipId: string;
  fullName?: string;
  email?: string;
  department?: string | null;
  liveStatus?: string;
  firstClockIn?: string | null;
  sessionCount?: number;
  shiftName?: string | null;
  late?: boolean;
  absent?: boolean;
};

type ReportMeta = {
  source?: string;
  rowCount: number;
};

function fmtClockIn(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function AdminReportsPage() {
  const [day, setDay] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportMeta, setReportMeta] = useState<ReportMeta | null>(null);
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    const [meRes, attRes, reportRes] = await Promise.all([
      fetch("/api/me"),
      fetch(`/api/admin/attendance?day=${d}`),
      fetch("/api/reports/attendance"),
    ]);

    if (meRes.ok) {
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
    }

    const attData = await attRes.json();
    if (!attRes.ok) {
      setError(attData.error || "Unable to load attendance");
      setRows([]);
      setLoading(false);
      return;
    }
    setRows(attData.rows || []);

    if (reportRes.ok) {
      const reportData = await reportRes.json();
      const archive = (reportData.rows || reportData.items || []) as unknown[];
      setReportMeta({
        source: reportData.source as string | undefined,
        rowCount: archive.length,
      });
    } else {
      setReportMeta(null);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    setDay(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!day) return;
    void load(day);
  }, [day, load]);

  function exportCsv() {
    const header = "Member,Email,Department,Live status,First clock-in,Sessions,Shift,Late,Absent\n";
    const body = rows
      .map((r) =>
        [
          r.fullName || "",
          r.email || "",
          r.department || "",
          r.liveStatus || "offline",
          r.firstClockIn || "",
          r.sessionCount ?? 0,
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
    a.download = `attendance-report-${day}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb="Insights / Reports"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("reports")}
      role={profile.role}
      actions={
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost text-sm"
            disabled={loading || !day}
            onClick={() => day && void load(day)}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            disabled={!rows.length}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Attendance report</h1>
          <p className="page-subtitle">Day roster from verified sessions — same view as daily attendance.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-[color:var(--muted)]">Day</label>
          <input
            type="date"
            className="dp-input w-auto"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
      </div>

      {reportMeta && reportMeta.rowCount > 0 ? (
        <p className="mb-4 text-xs text-[color:var(--muted)]">
          Historical archive ({reportMeta.source || "summaries"}): {reportMeta.rowCount} stored rows — use the day
          picker above for a readable daily export.
        </p>
      ) : null}

      <section className="panel overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-4">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No report rows" description="No attendance records for the selected day." />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Dept</th>
                  <th>Live status</th>
                  <th>First clock-in</th>
                  <th>Sessions</th>
                  <th>Shift</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.membershipId}>
                    <td>
                      <div className="font-medium">{r.fullName || "—"}</div>
                      {r.email ? (
                        <div className="text-xs text-[color:var(--muted)]">{r.email}</div>
                      ) : null}
                    </td>
                    <td className="text-[color:var(--muted)]">{r.department || "—"}</td>
                    <td>
                      <StatusBadge status={r.liveStatus || "offline"} />
                    </td>
                    <td className="tabular">{fmtClockIn(r.firstClockIn)}</td>
                    <td className="tabular">{r.sessionCount ?? 0}</td>
                    <td>{r.shiftName || "—"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {r.late ? <StatusBadge status="pending" label="Late" /> : null}
                        {r.absent ? <StatusBadge status="rejected" label="Absent" /> : null}
                        {!r.late && !r.absent ? (
                          <span className="text-[color:var(--muted)]">—</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}