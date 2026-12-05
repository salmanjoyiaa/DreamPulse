import Link from "next/link";
import { AttendanceCoverageChart } from "../_components/attendance-coverage-chart";
import { DashboardShell } from "../_components/dashboard-shell";
import { LivePulseBoard } from "../_components/live-pulse-board";
import { Sparkline } from "../_components/sparkline";
import { kpis } from "../_lib/mock";

const workforce = [
  { name: "Amara Okafor", dept: "Front desk", project: "Check-in operations", status: "Working", net: "6h 12m", device: "macOS", sync: "Synced" },
  { name: "Daniel Reyes", dept: "Guest support", project: "Guest messaging", status: "Working", net: "5h 48m", device: "Windows", sync: "Synced" },
  { name: "Priya Nair", dept: "Finance & ops", project: "Owner reporting", status: "On break", net: "4h 55m", device: "macOS", sync: "Synced" },
  { name: "Lucas Meyer", dept: "Guest support", project: "Unassigned", status: "Auto-break", net: "3h 41m", device: "Linux", sync: "Stale 3m" },
  { name: "Hana Sato", dept: "Onboarding", project: "Property onboarding", status: "Offline", net: "0h 00m", device: "Windows", sync: "Offline" },
];

export default function AdminPage() {
  return (
    <DashboardShell
      brand="DreamPulse by Dream Stays"
      workspace="Dream Stays"
      breadcrumb="Overview / Dashboard"
      profile={{ name: "Aisha Khan", role: "Owner · Admin" }}
      groups={[
        { title: "Overview", items: [{ href: "/admin", label: "Dashboard" }, { href: "/admin", label: "Live status" }] },
        { title: "Team", items: [{ href: "/admin/people", label: "People", badge: "25" }, { href: "/admin/people", label: "Departments" }] },
        { title: "Workforce", items: [{ href: "/dashboard/timesheet", label: "Attendance" }, { href: "/admin/settings", label: "Shifts" }, { href: "/admin/approvals", label: "Leave", badge: "3" }] },
        { title: "Activity", items: [{ href: "/dashboard", label: "Screenshots" }, { href: "/admin", label: "Activity" }] },
        { title: "Projects", items: [{ href: "/dashboard/projects", label: "Projects" }] },
        { title: "Reports", items: [{ href: "/admin", label: "Reports" }] },
        { title: "Administration", items: [{ href: "/admin/settings", label: "Security & audit" }, { href: "/admin/settings", label: "Settings" }] },
      ]}
      actions={<Link href="/admin/approvals" className="btn-primary text-sm">Export</Link>}
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workforce overview</h1>
          <p className="text-sm text-[color:var(--muted)]">Live · {kpis.liveMembers} members · updated 12s ago</p>
        </div>
        <div className="loading-bar w-40" />
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        <Kpi label="Clocked In" value={kpis.clockedIn} note="+4 more than last Friday" points={[28, 30, 31, 29, 33, 34]} color="var(--green)" />
        <Kpi label="On-time arrivals" value="91%" note="+2.1 pts vs 4-week avg" points={[86, 87, 88, 89, 90, 91]} color="var(--green)" />
        <Kpi label="Net hours today" value={kpis.netHoursToday} note="Across verified intervals" points={[140, 160, 175, 190, 205, 212]} />
        <Kpi label="Unlogged time" value="18h 05m" note="Needs a project · 7 people" points={[10, 12, 14, 15, 17, 18]} color="var(--amber)" />
        <Kpi label="Pending approvals" value="9" note="3 older than 48 h" points={[4, 5, 6, 7, 8, 9]} color="var(--red)" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <section className="panel p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium">Attendance and coverage</h2>
            <div className="flex gap-3 text-xs text-[color:var(--muted)]">
              <span>Clocked in</span>
              <span>Scheduled</span>
            </div>
          </div>
          <AttendanceCoverageChart
            labels={["6a", "8a", "10a", "12p", "2p", "4p", "7p"]}
            solid={[4, 18, 30, 34, 33, 31, 12]}
            dashed={[8, 22, 35, 38, 38, 36, 16]}
            playheadAt={0.58}
          />
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium">Live status</h2>
          <div className="mb-3 flex h-2 overflow-hidden rounded">
            <div className="bg-[color:var(--green)]" style={{ width: "66%" }} />
            <div className="bg-[color:var(--amber)]" style={{ width: "13%" }} />
            <div className="bg-orange-700" style={{ width: "6%" }} />
            <div className="bg-zinc-500" style={{ width: "10%" }} />
            <div className="bg-[color:var(--red)]" style={{ width: "5%" }} />
          </div>
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[color:var(--green)]" />Working</span><span>31</span></li>
            <li className="flex justify-between"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[color:var(--amber)]" />On break</span><span>6</span></li>
            <li className="flex justify-between"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-orange-700" />Auto-break</span><span>3</span></li>
            <li className="flex justify-between"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-zinc-500" />Offline</span><span>5</span></li>
            <li className="flex justify-between"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[color:var(--red)]" />On leave</span><span>2</span></li>
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Attendance by department</h3>
          {[
            ["Front desk", 96],
            ["Finance & ops", 98],
            ["Guest support", 93],
            ["Housekeeping ops", 89],
            ["Onboarding", 84],
          ].map(([name, pct]) => (
            <div key={String(name)} className="mb-3">
              <div className="mb-1 flex justify-between text-xs">
                <span>{name}</span>
                <span>{pct}%</span>
              </div>
              <div className="h-2 rounded bg-white/10">
                <div className="h-2 rounded bg-[color:var(--pulse)]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ))}
        </section>
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Project utilization</h3>
          {[
            ["Guest messaging", "128h / 160h", 80],
            ["Check-in operations", "96h / 120h", 80],
            ["Channel manager sync", "54h / 80h", 67],
            ["Owner reporting", "41h / 40h", 100],
          ].map(([name, label, pct]) => (
            <div key={String(name)} className="mb-3">
              <div className="mb-1 flex justify-between text-xs">
                <span>{name}</span>
                <span className="text-[color:var(--muted)]">{label}</span>
              </div>
              <div className="h-2 rounded bg-white/10">
                <div className="h-2 rounded bg-[color:var(--pulse)]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ))}
        </section>
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium">Pending approvals</h3>
            <Link href="/admin/approvals" className="text-xs text-[color:var(--pulse)]">Open queue</Link>
          </div>
          {[
            ["Amara Okafor", "Time correction"],
            ["Daniel Reyes", "Leave request"],
            ["Priya Nair", "Time correction"],
          ].map(([name, type]) => (
            <div key={String(name)} className="mb-2 flex items-center justify-between rounded-lg border border-[color:var(--line)] px-3 py-2">
              <div>
                <p className="text-sm">{name}</p>
                <p className="text-xs text-[color:var(--muted)]">{type}</p>
              </div>
              <Link href="/admin/approvals" className="btn-ghost text-xs">Review</Link>
            </div>
          ))}
        </section>
      </div>

      <section className="panel mt-4 overflow-hidden">
        <div className="border-b border-[color:var(--line)] px-4 py-3 text-sm font-medium">Active workforce</div>
        <div className="grid grid-cols-7 gap-2 border-b border-[color:var(--line)] px-4 py-2 text-[11px] uppercase tracking-wide text-[color:var(--muted)]">
          <span>Member</span>
          <span>Department</span>
          <span>Project</span>
          <span>Status</span>
          <span>Net today</span>
          <span>Device</span>
          <span>Sync</span>
        </div>
        {workforce.map((row) => (
          <div key={row.name} className="row-hover grid grid-cols-7 gap-2 border-b border-white/5 px-4 py-2.5 text-sm">
            <span>{row.name}</span>
            <span className="text-[color:var(--muted)]">{row.dept}</span>
            <span className="text-[color:var(--muted)]">{row.project}</span>
            <span><Status status={row.status} /></span>
            <span className="tabular">{row.net}</span>
            <span>{row.device}</span>
            <span className={row.sync.includes("Stale") ? "text-[color:var(--amber)]" : "text-[color:var(--green)]"}>{row.sync}</span>
          </div>
        ))}
      </section>

      <section className="panel mt-4 p-4">
        <h3 className="mb-3 text-sm font-medium">Real-time employee pulses</h3>
        <LivePulseBoard />
      </section>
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
    <article className="panel kpi p-3">
      <p className="text-xs text-[color:var(--muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular">{value}</p>
      <p className="mt-1 text-[11px] text-[color:var(--muted)]">{note}</p>
      <Sparkline points={points} color={color} />
    </article>
  );
}

function Status({ status }: { status: string }) {
  const color =
    status === "Working"
      ? "text-[color:var(--green)] border-[color:var(--green)]/40"
      : status === "On break"
        ? "text-[color:var(--amber)] border-[color:var(--amber)]/40"
        : status === "Auto-break"
          ? "text-orange-300 border-orange-400/40"
          : "text-zinc-400 border-zinc-500/40";
  return <span className={`status-pill ${color}`}>{status}</span>;
}
