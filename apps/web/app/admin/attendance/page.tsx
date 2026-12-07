"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";

type AttendanceSession = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  state?: string;
};

type Row = {
  membershipId: string;
  fullName?: string;
  email?: string;
  department?: string | null;
  liveStatus?: string;
  firstClockIn?: string | null;
  sessionCount?: number;
  sessions?: AttendanceSession[];
  shiftName?: string | null;
  late?: boolean;
  absent?: boolean;
};

type FilterChip = "all" | "late" | "absent" | "working" | "offline";

const FILTER_CHIPS: { id: FilterChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "late", label: "Late" },
  { id: "absent", label: "Absent" },
  { id: "working", label: "Working" },
  { id: "offline", label: "Offline" },
];

function fmtClockIn(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function chipClass(active: boolean) {
  return active
    ? "btn-ghost border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-sm"
    : "btn-ghost text-sm";
}

export default function AdminAttendancePage() {
  const [day, setDay] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState<FilterChip>("all");
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/admin/attendance?day=${d}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load attendance");
      setRows([]);
      setLoading(false);
      return;
    }
    setRows(data.rows || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    setDay(new Date().toISOString().slice(0, 10));
    void (async () => {
      const meRes = await fetch("/api/me");
      if (!meRes.ok) return;
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
    })();
  }, []);

  useEffect(() => {
    if (!day) return;
    void load(day);
  }, [day, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (chip === "late" && !r.late) return false;
      if (chip === "absent" && !r.absent) return false;
      if (chip === "working" && r.liveStatus !== "working") return false;
      if (chip === "offline" && r.liveStatus !== "offline") return false;
      if (q) {
        const hay = `${r.fullName || ""} ${r.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, chip]);

  async function patchSession(sessionId: string, patch: Record<string, unknown>) {
    setBusySessionId(sessionId);
    const res = await fetch("/api/admin/attendance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, ...patch }),
    });
    setBusySessionId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    if (day) await load(day);
  }

  async function deleteSession(sessionId: string) {
    if (!window.confirm("Delete this attendance session? Related events may cascade.")) return;
    setBusySessionId(sessionId);
    const res = await fetch(
      `/api/admin/attendance?sessionId=${encodeURIComponent(sessionId)}`,
      { method: "DELETE" },
    );
    setBusySessionId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    if (day) await load(day);
  }

  function toLocalInput(iso: string) {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function exportCsv() {
    const header = "Member,Email,Department,Live status,First clock-in,Sessions,Shift,Late,Absent\n";
    const body = filtered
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
    a.download = `attendance-${day}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb="Operations / Attendance"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("attendance")}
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
            disabled={!filtered.length}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Attendance</h1>
        <p className="page-subtitle">Daily roster, clock-ins, sessions, and shift flags.</p>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-3">
          <label className="text-sm text-[color:var(--muted)]">Day</label>
          <input
            type="date"
            className="dp-input w-auto"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        <input
          type="search"
          className="dp-input min-w-[12rem] flex-1 sm:max-w-xs"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search members"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTER_CHIPS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={chipClass(chip === f.id)}
            onClick={() => setChip(f.id)}
          >
            {f.label}
          </button>
        ))}
        <span className="self-center text-xs text-[color:var(--muted)] tabular">
          {filtered.length} of {rows.length}
        </span>
      </div>

      <section className="panel overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-4">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No attendance rows"
            description={
              rows.length
                ? "No members match the current filters."
                : "No attendance records for this day."
            }
          />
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
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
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
                    <td className="text-right">
                      {(r.sessions?.length ?? 0) > 0 ? (
                        <button
                          type="button"
                          className="btn-ghost text-xs"
                          onClick={() =>
                            setExpandedId((id) => (id === r.membershipId ? null : r.membershipId))
                          }
                        >
                          {expandedId === r.membershipId ? "Hide" : "Sessions"}
                        </button>
                      ) : (
                        <span className="text-xs text-[color:var(--muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.map((r) =>
                  expandedId === r.membershipId && (r.sessions?.length ?? 0) > 0 ? (
                    <tr key={`${r.membershipId}-sessions`}>
                      <td colSpan={8} className="bg-black/20 px-4 py-3">
                        <ul className="space-y-2 text-xs">
                          {(r.sessions || []).map((s) => (
                            <li
                              key={s.id}
                              className="flex flex-wrap items-end gap-2 rounded-lg border border-[color:var(--line)] p-2"
                            >
                              <label className="min-w-[11rem] flex-1">
                                <span className="text-[color:var(--muted)]">Started</span>
                                <input
                                  type="datetime-local"
                                  className="dp-input mt-1"
                                  defaultValue={toLocalInput(s.startedAt)}
                                  disabled={busySessionId === s.id}
                                  onBlur={(e) => {
                                    const iso = new Date(e.target.value).toISOString();
                                    if (iso !== s.startedAt) void patchSession(s.id, { startedAt: iso });
                                  }}
                                />
                              </label>
                              <label className="min-w-[11rem] flex-1">
                                <span className="text-[color:var(--muted)]">Ended</span>
                                <input
                                  type="datetime-local"
                                  className="dp-input mt-1"
                                  defaultValue={s.endedAt ? toLocalInput(s.endedAt) : ""}
                                  disabled={busySessionId === s.id}
                                  onBlur={(e) => {
                                    if (!e.target.value) return;
                                    const iso = new Date(e.target.value).toISOString();
                                    if (iso !== (s.endedAt || "")) void patchSession(s.id, { endedAt: iso });
                                  }}
                                />
                              </label>
                              <div className="flex gap-1">
                                {!s.endedAt ? (
                                  <button
                                    type="button"
                                    className="btn-ghost text-[10px]"
                                    disabled={busySessionId === s.id}
                                    onClick={() => void patchSession(s.id, { endSession: true })}
                                  >
                                    End now
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="btn-ghost text-[10px] text-red-300"
                                  disabled={busySessionId === s.id}
                                  onClick={() => void deleteSession(s.id)}
                                >
                                  Delete
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ) : null,
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}