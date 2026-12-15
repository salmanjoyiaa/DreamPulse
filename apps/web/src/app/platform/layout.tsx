import { myAvatar } from "@/lib/avatars";
import { AppShell, type ShellNotification } from "@/components/shell/app-shell";
import type { NavGroup } from "@/components/shell/nav";
import { platformCounts } from "@/lib/data/platform";
import { env } from "@/lib/env";
import { requirePlatform } from "@/lib/session";

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const { session, supabase } = await requirePlatform();
  const n = await platformCounts();
  const e = env();

  const notifications: ShellNotification[] = [];
  if (n.policies) notifications.push({ id: "pol", title: `${n.policies} capture polic${n.policies === 1 ? "y" : "ies"} to review`, href: "/platform/policies" });
  if (n.quotes) notifications.push({ id: "quotes", title: `${n.quotes} new quotation request${n.quotes === 1 ? "" : "s"}`, href: "/platform/quotes" });
  if (n.provisioning) notifications.push({ id: "prov", title: `${n.provisioning} provisioning request${n.provisioning === 1 ? "" : "s"}`, href: "/platform/provisioning" });
  if (n.privacy) notifications.push({ id: "priv", title: `${n.privacy} open privacy request${n.privacy === 1 ? "" : "s"}`, detail: "Handled by each company", href: "/platform/privacy" });
  if (n.failingJobs) notifications.push({ id: "jobs", title: `${n.failingJobs} job${n.failingJobs === 1 ? "" : "s"} failing`, href: "/platform/jobs" });

  const groups: NavGroup[] = [
    {
      label: "Platform",
      items: [
        { href: "/platform", label: "Overview", icon: "dashboard", exact: true },
        { href: "/platform/companies", label: "Companies", icon: "companies" },
        { href: "/platform/revenue", label: "Revenue", icon: "revenue" },
        { href: "/platform/quotes", label: "Quotations", icon: "quotes", count: n.quotes || undefined, countTone: "primary" },
        { href: "/platform/provisioning", label: "Provisioning", icon: "provisioning", count: n.provisioning || undefined },
        { href: "/platform/policies", label: "Policy reviews", icon: "policies", count: n.policies || undefined, countTone: "primary" },
      ],
    },
    {
      label: "Operations",
      items: [
        { href: "/platform/health", label: "Infrastructure", icon: "health" },
        { href: "/platform/storage", label: "Storage & usage", icon: "storage" },
        { href: "/platform/jobs", label: "Jobs", icon: "jobs", count: n.failingJobs || undefined, countTone: "primary" },
      ],
    },
    {
      label: "Security",
      items: [
        { href: "/platform/audit", label: "Audit log", icon: "audit" },
        { href: "/platform/access", label: "Access reviews", icon: "access" },
        { href: "/platform/privacy", label: "Privacy requests", icon: "privacy", count: n.privacy || undefined },
      ],
    },
    {
      label: "Settings",
      items: [
        { href: "/platform/settings/general", label: "Platform settings", icon: "settings" },
        { href: "/platform/plans", label: "Plans", icon: "plans" },
        { href: "/platform/download", label: "Desktop app", icon: "download" },
        { href: "/platform/settings/seed-data", label: "Demo data", icon: "seed" },
      ],
    },
  ];

  return (
    <AppShell
      area="platform"
      brandSubline="Platform"
      groups={groups}
      org={{ id: "platform", name: "Console", initials: "PL", subline: "All companies" }}
      user={{ name: session.full_name, role: "Super admin", avatar: await myAvatar(supabase, session.profile?.avatar_path) }}
      envLabel={`${e.APP_ENV === "production" ? "Production" : e.APP_ENV === "staging" ? "Staging" : "Development"}`}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
