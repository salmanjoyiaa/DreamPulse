"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AttendanceCoverageChart } from "../_components/attendance-coverage-chart";
import { DashboardShell } from "../_components/dashboard-shell";
import { LivePulseBoard } from "../_components/live-pulse-board";
import { LiveStatusDonut } from "../_components/live-status-donut";
import { Sparkline } from "../_components/sparkline";
import { StatusBadge } from "../_components/status-badge";
import { AppSiteIcon } from "../_lib/app-icons";
import { adminNav } from "../_lib/nav-groups";

type Employee = {
  membershipId: string;
  fullName: string;
  department: string | null;
  liveStatus: string;
  isActive: boolean;
};

type PulseSummary = {
  working: number;
  onBreak: number;
  autoBreak: number;
  offline: number;
  onLeave: number;
};

type ActivityItem = { kind: string; label: string; seconds: number };
type ApprovalItem = {
  id: string;
  member: string;
  type: string;
  detail: string;
  status: string;
  createdAt?: string;
};

type AttendanceSession = {
  id?: string;
  startedAt: string;
  endedAt: string | null;
  state?: string;
};

type AttendanceRow = {
  membershipId: string;
  fullName?: string;
  department?: string | null;
  liveStatus?: string;
  firstClockIn?: string | null;
  sessionCount?: number;
  sessions?: AttendanceSession[];
  shiftName?: string | null;
  late?: boolean;
  absent?: boolean;
};

type Project = { id: string; name: string; status: string; estimated_hours?: number | null };
type Assignment = { id: string; project_id: string; membership_id: string };

function fmtHours(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function sessionNetSeconds(sessions: AttendanceSession[] | undefined, nowMs: number) {
  if (!sessions?.length) return 0;
  let total = 0;
  for (const s of sessions) {
    const start = new Date(s.startedAt).getTime();
    if (!Number.isFinite(start)) continue;
    const end = s.endedAt ? new Date(s.endedAt).getTime() : nowMs > 0 ? nowMs : start;
    if (end > start) total += Math.floor((end - start) / 1000);
  }
  return total;
}

function allocateProjectSeconds(
  rows: AttendanceRow[],
  assignments: Assignment[],
  nowMs: number,
): { totalLogged: number; byProject: Map<string, number> } {
  const byMember = new Map<string, string[]>();
  for (const a of assignments) {
    const list = byMember.get(a.membership_id) || [];
    list.push(a.project_id);
    byMember.set(a.membership_id, list);
  }
  const byProject = new Map<string, number>();
  let totalLogged = 0;
  for (const row of rows) {
    const projectIds = byMember.get(row.membershipId);
    if (!projectIds?.length) continue;
    const net = sessionNetSeconds(row.sessions, nowMs);
    if (net <= 0) continue;
    const share = Math.floor(net / projectIds.length);
    for (const pid of projectIds) {
      byProject.set(pid, (byProject.get(pid) || 0) + share);
      totalLogged += share;
    }
  }
  return { totalLogged, byProject };
}

export default function AdminPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [teamsCount, setTeamsCount] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [staleApprovals, setStaleApprovals] = useState(0);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [rosterFilter, setRosterFilter] = useState<"all" | "working" | "break" | "offline" | "leave">("all");
  const [decideError, setDecideError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [summary, setSummary] = useState<PulseSummary>({
    working: 0,
    onBreak: 0,
    autoBreak: 0,
    offline: 0,
    onLeave: 0,
  });
  const [series, setSeries] = useState<number[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [apps, setApps] = useState<ActivityItem[]>([]);
  const [activitySeconds, setActivitySeconds] = useState(0);
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRow[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: "Admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");
  const [seats, setSeats] = useState<{ used: number; limit: number; planLabel?: string } | null>(null);
  const [greeting, setGreeting] = useState("Hello");
  const [nowLabel, setNowLabel] = useState("");
  const [nowTick, setNowTick] = useState(0);

  useEffect(() => {
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  async function load() {
    const day = new Date().toISOString().slice(0, 10);
    const [meRes, empRes, teamsRes, pulseRes, approvalsRes, activityRes, attendanceRes, projectsRes] =
      await Promise.all([
        fetch("/api/me"),
        fetch("/api/admin/employees"),
        fetch("/api/admin/teams"),
        fetch("/api/pulse"),
        fetch("/api/approvals"),
        fetch("/api/admin/activity"),
        fetch(`/api/admin/attendance?day=${day}`),
        fetch("/api/admin/projects"),
      ]);
    const me = await meRes.json();
    const empData = await empRes.json();
    const teamsData = await teamsRes.json();
    const pulseData = await pulseRes.json();
    const approvalsData = await approvalsRes.json();
    const activityData = await activityRes.json();
    const attendanceData = await attendanceRes.json();
    const projectsData = projectsRes.ok ? await projectsRes.json() : { projects: [], assignments: [] };

    if (meRes.ok) {
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
      if (me.organization?.employeeLimit) {
        setSeats({
          used: me.organization.activeSeatCount || 0,
          limit: me.organization.employeeLimit,
          planLabel: `${me.organization.planTier || "basic"} plan`,
        });
      }
    }

    if (!empRes.ok) {
      setError(empData.error || empData.message || "Unable to load workforce");
      return;
    }

    setEmployees(empData.employees || []);
    setTeamsCount((teamsData.teams || []).length);
    if (pulseRes.ok) {
      setSummary({
        working: pulseData.summary?.working || 0,
        onBreak: pulseData.summary?.onBreak || 0,
        autoBreak: pulseData.summary?.autoBreak || 0,
        offline: pulseData.summary?.offline || 0,
        onLeave: pulseData.summary?.onLeave || 0,
      });
      setSeries(pulseData.pulseSeries || []);
      setUpdatedAt(pulseData.updatedAt || null);
    }
    if (approvalsRes.ok) {
      const items = (approvalsData.items || []) as ApprovalItem[];
      const open = items.filter((i) => i.status === "open");
      const cutoff = Date.now() - 48 * 60 * 60 * 1000;
      setApprovals(open.slice(0, 6));
      setPendingApprovals(open.length);
      setStaleApprovals(
        open.filter((i) => i.createdAt && new Date(i.createdAt).getTime() < cutoff).length,
      );
    }
    if (activityRes.ok) {
      const appList = (activityData.apps || []) as ActivityItem[];
      setApps(appList);
      const actTotal = [...(activityData.apps || []), ...(activityData.sites || [])].reduce(
        (sum: number, row: ActivityItem) => sum + (row.seconds || 0),
        0,
      );
      setActivitySeconds(actTotal);
    }
    if (attendanceRes.ok) {
      setAttendanceRows(attendanceData.rows || []);
    }
    if (projectsRes.ok) {
      setProjects((projectsData.projects || []).filter((p: Project) => p.status !== "archived"));
      setAssignments(projectsData.assignments || []);
    }
    setError(null);
  }

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    setNowLabel(
      new Date().toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    );
    void load();
    const id = setInterval(() => void load(), 15000);
    return () => clearInterval(id);
  }, []);

  const active = employees.filter((e) => e.isActive);
  const clockedIn = summary.working + summary.onBreak + summary.autoBreak;

  const attendanceStats = useMemo(() => {
    const withClockIn = attendanceRows.filter((r) => r.firstClockIn);
    const onTime = withClockIn.filter((r) => !r.late).length;
    const onTimePct = withClockIn.length ? Math.round((onTime / withClockIn.length) * 100) : null;

    const netByMember = new Map<string, number>();
    let netTotal = 0;
    let peopleWithTime = 0;
    for (const row of attendanceRows) {
      const net = sessionNetSeconds(row.sessions, nowTick);
      if (net > 0) {
        netByMember.set(row.membershipId, net);
        netTotal += net;
        peopleWithTime += 1;
      }
    }

    const { totalLogged, byProject } = allocateProjectSeconds(attendanceRows, assignments, nowTick);
    const loggedSeconds =
      totalLogged > 0 ? totalLogged : activitySeconds > 0 ? Math.min(activitySeconds, netTotal) : 0;
    const loggedNote =
      totalLogged > 0
        ? netTotal > 0
          ? `${Math.round((totalLogged / netTotal) * 100)}% of net time (assigned projects)`
          : "From project assignments"
        : activitySeconds > 0
          ? "Tracked activity while clocked in"
          : "Assign projects to attribute time";

    const scheduledStaff =
      attendanceRows.filter((r) => r.shiftName).length ||
      attendanceRows.filter((r) => !r.absent || r.firstClockIn).length ||
      active.length;

    return {
      onTimePct,
      onTimeCount: onTime,
      withClockIn: withClockIn.length,
      netTotal,
      peopleWithTime,
      netByMember,
      loggedSeconds,
      loggedNote,
      byProject,
      scheduledStaff,
    };
  }, [attendanceRows, assignments, activitySeconds, active.length, nowTick]);

  const projectNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of projects) m.set(p.id, p.name);
    return m;
  }, [projects]);

  const memberPrimaryProject = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of assignments) {
      if (!m.has(a.membership_id)) {
        m.set(a.membership_id, projectNameById.get(a.project_id) || "—");
      }
    }
    return m;
  }, [assignments, projectNameById]);

  const projectBars = useMemo(() => {
    const activeProjects = projects.filter((p) => p.status === "active");
    if (!activeProjects.length) return [];

    const assignCount = new Map<string, number>();
    for (const a of assignments) {
      assignCount.set(a.project_id, (assignCount.get(a.project_id) || 0) + 1);
    }

    const rows = activeProjects.map((p) => {
      const fromSessions = attendanceStats.byProject.get(p.id) || 0;
      const count = assignCount.get(p.id) || 0;
      const estHours = p.estimated_hours ?? 0;
      let seconds = fromSessions;
      let honest = "Session time on assignment";
      if (seconds <= 0 && count > 0 && attendanceStats.netTotal > 0) {
        const weight = activeProjects.reduce((s, x) => s + (assignCount.get(x.id) || 0), 0) || 1;
        seconds = Math.floor((attendanceStats.netTotal * count) / weight);
        honest = "Est. share by headcount";
      } else if (seconds <= 0 && estHours > 0) {
        const weight = activeProjects.reduce((s, x) => s + (x.estimated_hours || 0), 0) || 1;
        seconds = Math.floor((attendanceStats.netTotal * estHours) / weight);
        honest = "Est. from estimated hours";
      } else if (seconds <= 0) {
        honest = count ? `${count} assigned` : "No data";
      }
      return {
        id: p.id,
        name: p.name,
        seconds,
        honest,
        assignCount: count,
      };
    });

    return rows
      .filter((r) => r.seconds > 0 || r.assignCount > 0)
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 8);
  }, [projects, assignments, attendanceStats]);

  const maxProjectSec = Math.max(1, ...projectBars.map((p) => p.seconds));

  const deptBars = useMemo(() => {
    const map = new Map<string, { total: number; working: number }>();
    for (const e of active) {
      const key = e.department || "Unassigned";
      const cur = map.get(key) || { total: 0, working: 0 };
      cur.total += 1;
      if (e.liveStatus === "working") cur.working += 1;
      map.set(key, cur);
    }
    return [...map.entries()]
      .map(([name, v]) => ({
        name,
        working: v.working,
        total: v.total,
        pct: Math.round((v.working / Math.max(v.total, 1)) * 100),
      }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 6);
  }, [active]);

  const labels = ["-6h", "-5h", "-4h", "-3h", "-2h", "-1h", "now"];
  const chartSolid = series.length ? series : [0, 0, 0, 0, 0, 0, clockedIn];
  const chartDashed = chartSolid.map(
    () => attendanceStats.scheduledStaff || active.length || 1,
  );
  const maxApp = Math.max(1, ...apps.map((a) => a.seconds));

  const rosterRows = useMemo(() => {
    return active.filter((e) => {
      if (rosterFilter === "all") return true;
      if (rosterFilter === "working") return e.liveStatus === "working";
      if (rosterFilter === "break") return e.liveStatus === "on_break" || e.liveStatus === "auto_break";
      if (rosterFilter === "leave") return e.liveStatus === "on_leave";
      return e.liveStatus === "offline" || !e.liveStatus;
    });
  }, [active, rosterFilter]);

  const donutSegments = useMemo(
    () => [
      { key: "working", label: "Working", value: summary.working, color: "var(--pulse)" },
      { key: "on_break", label: "On break", value: summary.onBreak, color: "var(--amber)" },
      { key: "auto_break", label: "Auto-break", value: summary.autoBreak, color: "#a78bfa" },
      { key: "offline", label: "Offline", value: summary.offline, color: "#71717a" },
      { key: "on_leave", label: "On leave", value: summary.onLeave, color: "var(--red)" },
    ],
    [summary],
  );

  async function exportTodayCsv() {
    setExportBusy(true);
    try {
      const day = new Date().toISOString().slice(0, 10);
      const res = await fetch(`/api/admin/attendance?day=${day}`);
      const data = await res.json();
      const rows = (data.rows || []) as AttendanceRow[];
      const header = "Name,Department,Live,FirstClockIn,Sessions,Shift,Late,Absent\n";
      const body = rows
        .map((r) =>
          [
            r.fullName || "",
            r.department || "",
            r.liveStatus || "",
            r.firstClockIn || "",
            String(r.sessionCount ?? 0),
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
    } finally {
      setExportBusy(false);
    }
  }

  async function decideApproval(id: string, status: "approved" | "rejected") {
    setDecideError(null);
    const res = await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setDecideError(body.error || "Could not update approval");
      return;
    }
    setApprovals((prev) => prev.filter((a) => a.id !== id));
    setPendingApprovals((n) => Math.max(0, n - 1));
    setStaleApprovals((n) => Math.max(0, n - 1));
  }

  const updatedAgo =
    updatedAt != null && nowTick > 0
      ? `${Math.max(0, Math.floor((nowTick - new Date(updatedAt).getTime()) / 1000))}s ago`
      : null;

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb={`${workspace} / Dashboard`}
      planBadge={seats?.planLabel}
      seats={seats}
      profile={profile}
      groups={adminNav("overview", {
        people: String(active.length || ""),
        approvals: pendingApprovals ? String(pendingApprovals) : undefined,
      })}
      role={profile.role}
      actions={
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost text-sm"
            disabled={exportBusy}
            onClick={() => void exportTodayCsv()}
          >
            {exportBusy ? "Exporting…" : "Export today"}
          </button>
          <Link href="/admin/people" className="btn-primary text-sm">
            + Add employee
          </Link>
        </div>
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl border border-[color:var(--red)]/30 bg-[color:var(--red)]/10 px-3 py-2 text-sm text-[color:var(--red)]">
          {error}
        </p>
      ) : null}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            {greeting}, {profile.name.split(" ")[0]}
          </h1>
          <p className="page-subtitle flex flex-wrap items-center gap-2">
            <span className="live-badge">
              <span className="pulse-dot" />
              Live
            </span>
            <span>
              {active.length} members · {teamsCount} teams
              {updatedAgo ? ` · updated ${updatedAgo}` : ""}
            </span>
            {nowLabel ? <span className="text-[color:var(--muted)]">· {nowLabel}</span> : null}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Kpi
          label="On shift"
          value={`${clockedIn}/${active.length}`}
          note="Clocked in + on break"
          points={chartSolid}
          color="var(--green)"
        />
        <Kpi
          label="On-time arrivals"
          value={attendanceStats.onTimePct != null ? `${attendanceStats.onTimePct}%` : "—"}
          note={
            attendanceStats.withClockIn
              ? `${attendanceStats.onTimeCount}/${attendanceStats.withClockIn} with first clock-in`
              : "No clock-ins yet today"
          }
          points={chartSolid}
          color="var(--green)"
        />
        <Kpi
          label="Net hours today"
          value={attendanceStats.netTotal ? fmtHours(attendanceStats.netTotal) : "—"}
          note={
            attendanceStats.peopleWithTime
              ? `Across ${attendanceStats.peopleWithTime} people`
              : "From attendance sessions"
          }
          points={chartSolid}
        />
        <Kpi
          label="Logged to projects"
          value={attendanceStats.loggedSeconds ? fmtHours(attendanceStats.loggedSeconds) : "—"}
          note={attendanceStats.loggedNote}
          points={chartSolid}
          color="var(--pulse)"
        />
        <Kpi
          label="Pending approvals"
          value={String(pendingApprovals)}
          note={staleApprovals ? `${staleApprovals} waiting over 48h` : "Open requests"}
          points={[pendingApprovals]}
          color={staleApprovals ? "var(--red)" : undefined}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Attendance coverage</h2>
            <span className="text-xs text-[color:var(--muted)]">Solid = clocked in · dashed = scheduled</span>
          </div>
          <AttendanceCoverageChart
            labels={labels}
            solid={chartSolid}
            dashed={chartDashed}
            playheadAt={0.92}
          />
        </section>
        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Live status</h2>
            <span className="text-xs tabular text-[color:var(--muted)]">{active.length} members</span>
          </div>
          <LiveStatusDonut
            segments={donutSegments}
            centerTop={String(clockedIn)}
            centerBottom="on shift"
          />
        </section>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <section className="panel p-5">
          <div className="section-head">
            <h3 className="section-title">Department coverage</h3>
          </div>
          {deptBars.length ? (
            <div className="space-y-3.5">
              {deptBars.map((d) => (
                <div key={d.name}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span>{d.name}</span>
                    <span className="tabular text-[color:var(--muted)]">
                      {d.working}/{d.total} · {d.pct}%
                    </span>
                  </div>
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="absolute inset-y-0 left-0 rounded-full bg-[color:var(--pulse)]"
                      style={{ width: `${d.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">No department data yet.</p>
          )}
        </section>

        <section className="panel p-5">
          <div className="section-head">
            <h3 className="section-title">Project utilization</h3>
            <Link href="/admin/projects" className="section-link">
              Projects →
            </Link>
          </div>
          {projectBars.length ? (
            <div className="space-y-3.5">
              <p className="text-[11px] text-[color:var(--muted)]">
                Bars use session time on assignments when available; otherwise labeled estimates.
              </p>
              {projectBars.map((p) => (
                <div key={p.id}>
                  <div className="mb-1.5 flex justify-between gap-2 text-xs">
                    <span className="truncate">{p.name}</span>
                    <span className="shrink-0 tabular text-[color:var(--muted)]">
                      {p.seconds > 0 ? fmtHours(p.seconds) : "—"}
                    </span>
                  </div>
                  <div className="meter">
                    <span style={{ width: `${Math.round((p.seconds / maxProjectSec) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] text-[color:var(--muted)]">{p.honest}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">
              No active projects or assignments. Create a project and assign members to see utilization.
            </p>
          )}
        </section>

        <section className="panel p-5">
          <div className="section-head">
            <h3 className="section-title">Approvals</h3>
            <Link href="/admin/approvals" className="section-link">
              View all →
            </Link>
          </div>
          {decideError ? <p className="mb-2 text-xs text-[color:var(--red)]">{decideError}</p> : null}
          <ul className="space-y-2.5">
            {approvals.map((a) => {
              const initials = a.member
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? "")
                .join("");
              return (
                <li
                  key={a.id}
                  className="flex items-start gap-3 rounded-xl border border-[color:var(--line)] bg-black/15 px-3 py-2.5"
                >
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[color:var(--pulse)]/15 text-[11px] font-semibold text-[color:var(--pulse)]">
                    {initials || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{a.member}</div>
                    <div className="truncate text-xs text-[color:var(--muted)]">
                      {a.type} · {a.detail}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="btn-primary px-2.5 py-1 text-[11px]"
                        onClick={() => void decideApproval(a.id, "approved")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn-ghost px-2.5 py-1 text-[11px]"
                        onClick={() => void decideApproval(a.id, "rejected")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
            {approvals.length === 0 ? (
              <li className="rounded-xl border border-dashed border-[color:var(--line)] px-3 py-8 text-center text-sm text-[color:var(--muted)]">
                No open approvals.
              </li>
            ) : null}
          </ul>
        </section>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <section className="panel p-5 lg:col-span-1">
          <div className="section-head">
            <h3 className="section-title">Live roster</h3>
            <Link href="/admin/people" className="section-link">
              People →
            </Link>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All"],
                ["working", "Working"],
                ["break", "Break"],
                ["offline", "Offline"],
                ["leave", "Leave"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  rosterFilter === key
                    ? "border-[color:var(--pulse)]/50 bg-[color:var(--pulse)]/15 text-[color:var(--pulse)]"
                    : "border-[color:var(--line)] text-[color:var(--muted)] hover:text-white"
                }`}
                onClick={() => setRosterFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Project</th>
                  <th>Status</th>
                  <th className="text-right">Net today</th>
                </tr>
              </thead>
              <tbody>
                {rosterRows.slice(0, 10).map((e) => {
                  const net = attendanceStats.netByMember.get(e.membershipId);
                  return (
                    <tr key={e.membershipId}>
                      <td className="font-medium">{e.fullName}</td>
                      <td className="max-w-[8rem] truncate text-[color:var(--muted)]">
                        {memberPrimaryProject.get(e.membershipId) || "—"}
                      </td>
                      <td>
                        <StatusBadge status={e.liveStatus} />
                      </td>
                      <td className="text-right tabular text-[color:var(--muted)]">
                        {net != null && net > 0 ? fmtHours(net) : "—"}
                      </td>
                    </tr>
                  );
                })}
                {!rosterRows.length ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[color:var(--muted)]">
                      No members match this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel p-5">
          <div className="section-head">
            <h3 className="section-title">Top applications</h3>
            <Link href="/admin/activity" className="section-link">
              Activity →
            </Link>
          </div>
          {apps.length ? (
            <div className="space-y-3">
              {apps.slice(0, 7).map((a) => (
                <div key={a.label} className="flex items-center gap-2.5">
                  <AppSiteIcon label={a.label} kind="app" size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex justify-between gap-2 text-xs">
                      <span className="truncate">{a.label}</span>
                      <span className="shrink-0 tabular text-[color:var(--muted)]">{fmtHours(a.seconds)}</span>
                    </div>
                    <div className="meter">
                      <span style={{ width: `${Math.round((a.seconds / maxApp) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">
              No app time yet. Publish a policy with app tracking, then clock in on the desktop tracker.
            </p>
          )}
        </section>

        <section className="panel p-5" id="live">
          <div className="section-head">
            <h2 className="section-title">Realtime board</h2>
            <span className="live-badge">
              <span className="pulse-dot" />
              Streaming
            </span>
          </div>
          <LivePulseBoard />
        </section>
      </div>
    </DashboardShell>
  );
}

function Kpi({
  label,
  value,
  note,
  points,
  color,
}: {
  label: string;
  value: string;
  note: string;
  points: number[];
  color?: string;
}) {
  return (
    <article className="panel kpi p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--muted)]">{label}</p>
      <p className="mt-2.5 text-[1.65rem] font-semibold tabular tracking-tight" style={color ? { color } : undefined}>
        {value}
      </p>
      <p className="mt-1.5 text-xs text-[color:var(--muted)]">{note}</p>
      <div className="mt-3 opacity-90">
        <Sparkline points={points.length ? points : [0, 0, 1]} />
      </div>
    </article>
  );
}