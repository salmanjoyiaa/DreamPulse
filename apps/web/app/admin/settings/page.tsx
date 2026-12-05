import { AppShell } from "../../_components/app-shell";

export default function AdminSettingsPage() {
  return (
    <AppShell title="Policy settings" subtitle="Tracking, retention and privacy controls">
      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <SettingCard title="Screenshot retention" value="7 days fixed" />
        <SettingCard title="Idle warning / auto break" value="4m warning / 5m auto-break" />
        <SettingCard title="Pulse model" value="Hybrid desktop heartbeat + web presence fallback" />
        <SettingCard title="AI assistant mode" value="Read-only analytics" />
      </section>
    </AppShell>
  );
}

function SettingCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-sm border border-white/15 bg-[color:var(--panel)] p-4">
      <p className="text-sm text-[color:var(--muted)]">{title}</p>
      <p className="mt-2 text-lg">{value}</p>
    </div>
  );
}
