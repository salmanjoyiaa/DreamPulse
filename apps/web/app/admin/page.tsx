"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AttendanceCoverageChart } from "../_components/attendance-coverage-chart";
import { DashboardShell } from "../_components/dashboard-shell";
import { LivePulseBoard } from "../_components/live-pulse-board";
import { Sparkline } from "../_components/sparkline";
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
type ApprovalItem = { id: string; member: string; type: string; detail: string; status: string };

function fmtHours(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export default function AdminPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [teamsCount, setTeamsCount] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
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
  const [sites, setSites] = useState<ActivityItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: "Admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");
  const [seats, setSeats] = useState<{ used: number; limit: number; planLabel?: string } | null>(null);
  const [greeting, setGreeting] = useState("Hello");

  async function load() {
    const [meRes, empRes, teamsRes, pulseRes, approvalsRes, activityRes] = await Promise.all([
      fetch("/api/me"),
      fetch("/api/admin/employees"),
      fetch("/api/admin/teams"),
      fetch("/api/pulse"),
      fetch("/api/approvals"),
      fetch("/api/admin/activity"),
    ]);
    const me = await meRes.json();
    const empData = await empRes.json();
    const teamsData = await teamsRes.json();
    const pulseData = await pulseRes.json();
    const approvalsData = await approvalsRes.json();
    const activityData = await activityRes.json();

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
      setApprovals(items.filter((i) => i.status === "open").slice(0, 6));
      setPendingApprovals(items.filter((i) => i.status === "open").length);
    }
    if (activityRes.ok) {
      setApps(activityData.apps || []);
      setSites(activityData.sites || []);
    }
    setError(null);
  }

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    void load();
    const id = setInterval(() => void load(), 15000);
    return () => clearInterval(id);
  }, []);

  const active = employees.filter((e) => e.isActive);
  const clockedIn = summary.working + summary.onBreak + summary.autoBreak;
  const statusPct = useMemo(() => {
    const sum =
      summary.working + summary.onBreak + summary.autoBreak + summary.offline + summary.onLeave || 1;
    return {
      working: (summary.working / sum) * 100,
      onBreak: (summary.onBreak / sum) * 100,
      autoBreak: (summary.autoBreak / sum) * 100,
      offline: (summary.offline / sum) * 100,
      onLeave: (summary.onLeave / sum) * 100,
    };
  }, [summary]);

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
      .slice(0, 6);
  }, [active]);

  const labels = ["-6h", "-5h", "-4h", "-3h", "-2h", "-1h", "now"];
  const chartSolid = series.length ? series : [0, 0, 0, 0, 0, 0, clockedIn];
  const maxApp = Math.max(1, ...apps.map((a) => a.seconds));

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
          <Link href="/admin/attendance" className="btn-ghost text-sm">
            Export
          </Link>
          <Link href="/admin/people" className="btn-primary text-sm">
            + Add employee
          </Link>
        </div>
      }
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting}, {profile.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-[color:var(--muted)]">
            Live · {active.length} members · {teamsCount} teams
            {updatedAt ? ` · updated ${new Date(updatedAt).toLocaleTimeString()}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        <Kpi label="On shift" value={`${clockedIn}/${active.length}`} note="Working + breaks" points={chartSolid} color="var(--green)" />
        <Kpi label="Working" value={String(summary.working)} note="Active now" points={chartSolid} color="var(--green)" />
        <Kpi
          label="On break"
          value={String(summary.onBreak + summary.autoBreak)}
          note={`${summary.autoBreak} auto`}
          points={chartSolid}
          color="var(--red)"
        />
        <Kpi label="Offline" value={String(summary.offline)} note="Not on the clock" points={chartSolid} />
        <Kpi
          label="Pending approvals"
          value={String(pendingApprovals)}
          note="Open requests"
          points={[pendingApprovals]}
          color="var(--red)"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <section className="panel p-4">
          <h2 className="mb-2 text-sm font-medium">Attendance coverage (live pulses)</h2>
          <AttendanceCoverageChart labels={labels} solid={chartSolid} dashed={[]} playheadAt={0.92} />
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Live status</h2>
          <div className="mb-3 flex h-2 overflow-hidden rounded">
            <div className="bg-[color:var(--green)]" style={{ width: `${statusPct.working}%` }} />
            <div className="bg-[color:var(--red)]" style={{ width: `${statusPct.onBreak}%` }} />
            <div className="bg-orange-700" style={{ width: `${statusPct.autoBreak}%` }} />
            <div className="bg-zinc-500" style={{ width: `${statusPct.offline}%` }} />
            <div className="bg-[color:var(--amber)]" style={{ width: `${statusPct.onLeave}%` }} />
          </div>
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>Working</span><span>{summary.working}</span></li>
            <li className="flex justify-between"><span>On break</span><span>{summary.onBreak}</span></li>
            <li className="flex justify-between"><span>Auto-break</span><span>{summary.autoBreak}</span></li>
            <li className="flex justify-between"><span>Offline</span><span>{summary.offline}</span></li>
            <li className="flex justify-between"><span>On leave</span><span>{summary.onLeave}</span></li>
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Department coverage</h3>
          {deptBars.length ? (
            deptBars.map((d) => (
              <div key={d.name} className="mb-3">
                <div className="mb-1 flex justify-between text-xs">
                  <span>{d.name}</span>
                  <span>
                    {d.working}/{d.total}
                  </span>
                </div>
                <div className="h-2 rounded bg-white/10">
                  <div className="h-2 rounded bg-[color:var(--pulse)]" style={{ width: `${d.pct}%` }} />
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-[color:var(--muted)]">No department data yet.</p>
          )}
        </section>

        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium">Top applications</h3>
            <Link href="/admin/activity" className="text-xs text-[color:var(--pulse)]">
              Activity
            </Link>
          </div>
          {apps.length ? (
            apps.slice(0, 6).map((a) => (
              <div key={a.label} className="mb-2">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="truncate pr-2">{a.label}</span>
                  <span className="tabular text-[color:var(--muted)]">{fmtHours(a.seconds)}</span>
                </div>
                <div className="h-1.5 rounded bg-white/10">
                  <div
                    className="h-1.5 rounded bg-[color:var(--pulse)]"
                    style={{ width: `${Math.round((a.seconds / maxApp) * 100)}%` }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-[color:var(--muted)]">
              No app time yet. Publish a policy with app tracking, then clock in on the desktop tracker.
            </p>
          )}
          {sites.length ? (
            <div className="mt-4 border-t border-[color:var(--line)] pt-3">
              <h4 className="mb-2 text-xs uppercase tracking-wide text-[color:var(--muted)]">Sites</h4>
              {sites.slice(0, 4).map((s) => (
                <div key={s.label} className="mb-1 flex justify-between text-xs">
                  <span className="truncate pr-2">{s.label}</span>
                  <span className="tabular text-[color:var(--muted)]">{fmtHours(s.seconds)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium">Approvals queue</h3>
            <Link href="/admin/approvals" className="text-xs text-[color:var(--pulse)]">
              View all
            </Link>
          </div>
          <ul className="space-y-2 text-sm">
            {approvals.map((a) => (
              <li key={a.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2">
                <div className="font-medium">{a.member}</div>
                <div className="text-xs text-[color:var(--muted)]">
                  {a.type} · {a.detail}
                </div>
              </li>
            ))}
            {approvals.length === 0 ? (
              <li className="text-[color:var(--muted)]">No open approvals.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Live roster</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[color:var(--muted)]">
                <tr>
                  <th className="py-2">Member</th>
                  <th>Dept</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {active.slice(0, 10).map((e) => (
                  <tr key={e.membershipId} className="border-t border-[color:var(--line)]/50">
                    <td className="py-2">{e.fullName}</td>
                    <td>{e.department || "—"}</td>
                    <td className="capitalize">{e.liveStatus.replaceAll("_", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel p-4" id="live">
          <h2 className="mb-3 text-sm font-medium">Realtime board</h2>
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
      <p className="text-xs text-[color:var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular" style={color ? { color } : undefined}>
        {value}
      </p>
      <p className="mt-2 text-xs text-[color:var(--muted)]">{note}</p>
      <div className="mt-3">
        <Sparkline points={points.length ? points : [0, 0, 1]} />
      </div>
    </article>
  );
}
