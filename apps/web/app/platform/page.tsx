import Link from "next/link";
import { AreaChart } from "../_components/area-chart";
import { DashboardShell } from "../_components/dashboard-shell";
import { LivePulseBoard } from "../_components/live-pulse-board";
import { Sparkline } from "../_components/sparkline";

const tenants = [
  { name: "Dream Stays", plan: "Business", members: 47, devices: 41, policy: "On · approved v3", status: "Active", last: "2m ago" },
  { name: "Harbor & Key", plan: "Pilot", members: 28, devices: 22, policy: "On · approved v2", status: "Active", last: "8m ago" },
  { name: "Skyline Stays", plan: "Trial", members: 12, devices: 9, policy: "Pending v3", status: "Onboarding", last: "1h ago" },
  { name: "Coastline Lodging", plan: "Team", members: 19, devices: 15, policy: "On · approved v3", status: "Active", last: "14m ago" },
];

const storage = [
  { name: "Harbor & Key Rentals", gb: 11.2 },
  { name: "Dream Stays", gb: 9.4 },
  { name: "Coastline Lodging", gb: 6.1 },
  { name: "Skyline Stays", gb: 3.8 },
];

export default function PlatformPage() {
  return (
    <DashboardShell
      brand="DreamPulse Platform"
      workspace="Production · eu-central"
      breadcrumb="Platform / Overview"
      profile={{ name: "Reza Malik", role: "Super admin" }}
      groups={[
        {
          title: "Platform",
          items: [
            { href: "/platform", label: "Overview" },
            { href: "/admin/people", label: "Tenants" },
            { href: "/admin/approvals", label: "Provisioning", badge: "3" },
          ],
        },
        {
          title: "Operations",
          items: [
            { href: "/platform", label: "System health" },
            { href: "/admin/settings", label: "Jobs & retention" },
            { href: "/admin/settings", label: "Storage" },
          ],
        },
        {
          title: "Security",
          items: [
            { href: "/admin/settings", label: "Audit log" },
            { href: "/admin/approvals", label: "Access reviews" },
            { href: "/admin/approvals", label: "Privacy requests", badge: "2" },
          ],
        },
        {
          title: "Business",
          items: [
            { href: "/admin/settings", label: "Plans & usage" },
            { href: "/admin/settings", label: "Settings" },
          ],
        },
      ]}
      actions={<span className="status-pill border-[color:var(--pulse)] text-[color:var(--pulse)]">Production</span>}
    >
      <div className="mb-2 h-[2px]">
        <div className="loading-bar" />
      </div>
      <div className="grid gap-3 md:grid-cols-5">
        <Kpi label="Active Tenants" value="12" note="+2 added this month" points={[4, 5, 6, 7, 8, 10, 12]} />
        <Kpi label="Members" value="684" note="+118 in 30 days" points={[420, 480, 520, 560, 610, 650, 684]} />
        <Kpi label="Enrolled Devices" value="541" note="79% of members" points={[300, 340, 390, 430, 480, 510, 541]} />
        <Kpi label="Uptime, 30 days" value="99.98%" note="Last incident 18 days ago" points={[99.9, 99.95, 100, 99.98, 99.99, 99.98, 99.98]} color="var(--green)" />
        <Kpi label="Storage" value="38.4 GB" note="/ 100 GB" points={[12, 18, 22, 27, 31, 35, 38]} />
      </div>

      <section className="panel mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium">Members and enrolled devices</h2>
          <span className="text-xs text-[color:var(--muted)]">Jul → Dec</span>
        </div>
        <AreaChart
          labels={["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}
          solid={[420, 470, 520, 580, 640, 684]}
          dashed={[280, 330, 380, 440, 500, 541]}
          playheadAt={0.92}
        />
      </section>

      <section className="panel mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium">Live workforce pulses (platform)</h2>
          <span className="text-xs text-[color:var(--muted)]">Realtime · hybrid heartbeats</span>
        </div>
        <AreaChart
          labels={["6a", "8a", "10a", "12p", "2p", "4p", "7p"]}
          solid={[4, 18, 30, 34, 33, 31, 12]}
          dashed={[8, 22, 35, 38, 38, 36, 16]}
          pulseOverlay={[3, 16, 28, 32, 30, 29, 11]}
          playheadAt={0.62}
        />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="border-b border-[color:var(--line)] px-4 py-3 text-sm font-medium">Tenants</div>
          <div className="grid grid-cols-7 gap-2 border-b border-[color:var(--line)] px-4 py-2 text-[11px] uppercase tracking-wide text-[color:var(--muted)]">
            <span className="col-span-2">Tenant</span>
            <span>Plan</span>
            <span>Members</span>
            <span>Devices</span>
            <span>Policy</span>
            <span>Status</span>
          </div>
          {tenants.map((t) => (
            <div key={t.name} className="row-hover grid grid-cols-7 gap-2 border-b border-white/5 px-4 py-2.5 text-sm">
              <span className="col-span-2 flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[color:var(--pulse)]/20 text-[11px]">{t.name.slice(0, 2)}</span>
                {t.name}
              </span>
              <span className="text-[color:var(--muted)]">{t.plan}</span>
              <span>{t.members}</span>
              <span>{t.devices}</span>
              <span className="text-xs text-[color:var(--muted)]">{t.policy}</span>
              <span className="text-xs text-[color:var(--green)]">{t.status}</span>
            </div>
          ))}
        </section>
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Provisioning requests</h3>
          <div className="space-y-3">
            {[
              { name: "Skyline Stays", action: "Approve" },
              { name: "Coastline Lodging", action: "Review" },
              { name: "Northwind Inns", action: "Approve" },
            ].map((item) => (
              <div key={item.name} className="flex items-center justify-between rounded-lg border border-[color:var(--line)] px-3 py-2">
                <span className="text-sm">{item.name}</span>
                <Link href="/admin/approvals" className="btn-primary text-xs">
                  {item.action}
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Storage by tenant</h3>
          <div className="space-y-3">
            {storage.map((s) => (
              <div key={s.name}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{s.name}</span>
                  <span className="text-[color:var(--muted)]">{s.gb} GB</span>
                </div>
                <div className="h-2 rounded bg-white/10">
                  <div className="h-2 rounded bg-[color:var(--pulse)]" style={{ width: `${(s.gb / 12) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">Security and compliance</h3>
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>Admins without MFA</span><span className="text-[color:var(--green)]">0</span></li>
            <li className="flex justify-between"><span>Policy versions awaiting approval</span><span className="text-[color:var(--amber)]">3</span></li>
            <li className="flex justify-between"><span>Retention job</span><span className="text-[color:var(--green)]">0 failed</span></li>
            <li className="flex justify-between"><span>Open privacy requests</span><span className="text-[color:var(--amber)]">2</span></li>
            <li className="flex justify-between"><span>Service-role key rotation</span><span className="text-[color:var(--green)]">41 days ago</span></li>
          </ul>
        </section>
        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-medium">System health</h3>
          <ul className="mb-4 space-y-2 text-sm">
            <li className="flex justify-between"><span>API</span><span className="text-[color:var(--green)]">Healthy</span></li>
            <li className="flex justify-between"><span>Realtime</span><span className="text-[color:var(--green)]">Healthy</span></li>
            <li className="flex justify-between"><span>Auth</span><span className="text-[color:var(--green)]">Healthy</span></li>
            <li className="flex justify-between"><span>Storage</span><span className="text-[color:var(--green)]">Normal</span></li>
            <li className="flex justify-between"><span>Scheduled jobs</span><span className="text-[color:var(--amber)]">1 retrying</span></li>
          </ul>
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
    <article className="panel kpi p-3">
      <p className="text-xs text-[color:var(--muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular">{value}</p>
      <p className="mt-1 text-[11px] text-[color:var(--muted)]">{note}</p>
      <div className="mt-2">
        <Sparkline points={points} color={color} />
      </div>
    </article>
  );
}
