import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

export default function AdminSettingsPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Administration / Settings"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("settings")}
      role="admin"
    >
      <h1 className="mb-4 text-xl font-semibold">Policy settings</h1>
      <section className="grid gap-4 md:grid-cols-2">
        <SettingCard title="Screenshot retention" value="7 days fixed" />
        <SettingCard title="Idle warning / auto break" value="4m warning / 5m auto-break" />
        <SettingCard title="Pulse model" value="Desktop heartbeat + Realtime live board" />
        <SettingCard title="AI assistant mode" value="Read-only analytics" />
      </section>
    </DashboardShell>
  );
}

function SettingCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-[color:var(--muted)]">{title}</p>
      <p className="mt-2 text-lg">{value}</p>
    </div>
  );
}
