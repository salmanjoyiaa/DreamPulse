import { myAvatar } from "@/lib/avatars";
import { PLANS } from "@dreampulse/config";
import { AppShell, type ShellNotification } from "@/components/shell/app-shell";
import type { NavGroup } from "@/components/shell/nav";
import { adminCounts } from "@/lib/data/admin-counts";
import { MeetingAlerts } from "@/components/meetings/meeting-live";
import { loadMyMeetings, meetingNotifications } from "@/lib/data/meetings";
import { loadPayrollTasks } from "@/lib/data/payroll";
import { companyFeatures, featureFor, requireArea } from "@/lib/session";
import { orgOf, roleLabel, withFeatures } from "@/lib/shell-data";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, supabase, company, companies } = await requireArea("app");
  const [n, people, projects, meetings] = await Promise.all([
    adminCounts(supabase, company.company_id),
    supabase.from("memberships").select("user_id, username, title, profile:profiles(full_name)").eq("company_id", company.company_id).eq("status", "active").limit(500),
    supabase.from("projects").select("id, name").eq("company_id", company.company_id).order("name").limit(200),
    loadMyMeetings(supabase, company.company_id),
  ]);
  const now = Date.now();
  const jump = [
    ...(people.data ?? []).map((m) => ({ id: `p:${m.user_id}`, label: m.profile?.full_name ?? m.username, group: "People", href: `/app/people/${m.user_id}`, detail: m.title ?? undefined })),
    ...(projects.data ?? []).map((p) => ({ id: `j:${p.id}`, label: p.name, group: "Project", href: "/app/projects" })),
  ];

  const notifications: ShellNotification[] = meetingNotifications(meetings, company.timezone, "/app/meetings");
  if (n.leave) notifications.push({ id: "leave", title: `${n.leave} leave request${n.leave === 1 ? "" : "s"} waiting`, href: "/app/approvals?tab=leave" });
  if (n.corrections) notifications.push({ id: "corr", title: `${n.corrections} time correction${n.corrections === 1 ? "" : "s"} to review`, href: "/app/approvals?tab=corrections" });
  if (n.swaps) notifications.push({ id: "swaps", title: `${n.swaps} shift swap${n.swaps === 1 ? "" : "s"} to review`, href: "/app/approvals?tab=swaps" });
  if (n.privacy) notifications.push({ id: "privacy", title: `${n.privacy} privacy request${n.privacy === 1 ? "" : "s"}`, detail: "Respond within 30 days", href: "/app/approvals?tab=privacy" });
  if (n.devices) notifications.push({ id: "devices", title: `${n.devices} device${n.devices === 1 ? "" : "s"} waiting for approval`, href: "/app/devices" });

  const features = await companyFeatures(company.company_id);
  const payroll = features.has("payroll") ? await loadPayrollTasks(supabase, company.company_id, company.timezone) : [];
  for (const t of payroll) notifications.push({ id: t.key, title: t.title, detail: t.detail, href: t.href });
  const groups: NavGroup[] = withFeatures<NavGroup>([
    { label: "Overview", items: [{ href: "/app", label: "Dashboard", icon: "dashboard", exact: true }, { href: "/app/live", label: "Live board", icon: "live" }] },
    { label: "People", items: [{ href: "/app/people", label: "People", icon: "people", count: n.members }, { href: "/app/teams", label: "Teams", icon: "teams" }, { href: "/app/meetings", label: "Meetings", icon: "meetings" }] },
    {
      label: "Time",
      items: [
        { href: "/app/attendance", label: "Attendance", icon: "attendance" },
        { href: "/app/approvals", label: "Approvals", icon: "approvals", count: n.approvals || undefined, countTone: "primary" },
        { href: "/app/leave", label: "Leave", icon: "leave" },
        { href: "/app/shifts", label: "Shifts", icon: "shifts" },
      ],
    },
    {
      label: "Work",
      items: [
        { href: "/app/projects", label: "Projects", icon: "projects" },
        { href: "/app/payroll", label: "Payroll", icon: "payroll", count: payroll.filter((t) => t.state !== "soon").length || undefined, countTone: "primary" },
        { href: "/app/activity", label: "Activity", icon: "activity" },
        { href: "/app/captures", label: "Captures", icon: "captures" },
      ],
    },
    {
      label: "Admin",
      items: [
        { href: "/app/policies", label: "Tracking", icon: "policies" },
        { href: "/app/devices", label: "Devices", icon: "devices", count: n.devices || undefined, countTone: "primary" },
        { href: "/app/reports", label: "Reports", icon: "reports" },
        { href: "/app/download", label: "Desktop app", icon: "download" },
        { href: "/app/audit", label: "Audit log", icon: "audit" },
        { href: "/app/settings", label: "Settings", icon: "settings" },
      ],
    },
  ], features, featureFor);

  return (
    <AppShell
      area="app"
      brandSubline="Admin"
      groups={groups}
      org={{ ...orgOf(company), subline: `${PLANS[company.plan_id].name} plan` }}
      orgs={companies.map(orgOf)}
      user={{ name: session.full_name, role: roleLabel(company), avatar: await myAvatar(supabase, session.profile?.avatar_path) }}
      plan={{ name: `${PLANS[company.plan_id].name} plan`, status: company.company_status, used: n.members, total: company.seat_limit }}
      notifications={notifications}
      jump={jump}
    >
      <MeetingAlerts companyId={company.company_id} userId={session.user_id} href="/app/meetings" meetings={meetings.filter((m) => m.joinUrl && m.endsAt > now).map((m) => ({ id: m.id, title: m.title, startsAt: m.startsAt, endsAt: m.endsAt, url: m.joinUrl! }))} />
      {children}
      <p className="mt-12 text-center text-xs text-faint">All times in {company.timezone}</p>
    </AppShell>
  );
}
