import { myAvatar } from "@/lib/avatars";
import { AppShell, type ShellNotification } from "@/components/shell/app-shell";
import type { NavGroup } from "@/components/shell/nav";
import { MeetingAlerts } from "@/components/meetings/meeting-live";
import { loadMyMeetings, meetingNotifications } from "@/lib/data/meetings";
import { companyFeatures, featureFor, requireArea } from "@/lib/session";
import { orgOf, roleLabel, withFeatures } from "@/lib/shell-data";

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  const { session, supabase, company, companies } = await requireArea("me");
  const C = company.company_id;
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const [policy, leave, corrections, meetings] = await Promise.all([
    supabase.from("capture_policies").select("id, version, require_acknowledgement").eq("company_id", C).eq("status", "active").maybeSingle(),
    supabase.from("leave_requests").select("id, status, starts_on, reviewed_at").eq("company_id", C).eq("user_id", session.user_id).in("status", ["approved", "declined"]).gte("reviewed_at", since),
    supabase.from("time_corrections").select("id, status, work_date, reviewed_at").eq("company_id", C).eq("user_id", session.user_id).in("status", ["approved", "declined"]).gte("reviewed_at", since),
    loadMyMeetings(supabase, C),
  ]);
  const now = Date.now();

  const notifications: ShellNotification[] = meetingNotifications(meetings, company.timezone, "/me/meetings");
  if (policy.data?.require_acknowledgement) {
    const { data: ack } = await supabase.from("policy_acknowledgements").select("policy_id").eq("policy_id", policy.data.id).eq("user_id", session.user_id).maybeSingle();
    if (!ack) notifications.push({ id: "ack", title: `Review capture policy v${policy.data.version}`, detail: "Your company updated what is collected.", href: "/me/collected" });
  }
  for (const l of leave.data ?? []) notifications.push({ id: l.id, title: `Leave ${l.status}`, detail: `Starting ${l.starts_on}`, href: "/me/leave" });
  for (const c of corrections.data ?? []) notifications.push({ id: c.id, title: `Time correction ${c.status}`, detail: `For ${c.work_date}`, href: "/me/requests" });

  const features = await companyFeatures(C);
  const groups: NavGroup[] = withFeatures<NavGroup>([
    {
      label: "My work",
      items: [
        { href: "/me", label: "Dashboard", icon: "dashboard", exact: true },
        { href: "/me/timesheet", label: "Timesheet", icon: "timesheet" },
        { href: "/me/projects", label: "Projects", icon: "projects" },
        { href: "/me/meetings", label: "Meetings", icon: "meetings", count: meetings.filter((m) => !m.cancelled && m.endsAt > now).length || undefined, countTone: "primary" },
        { href: "/me/captures", label: "My captures", icon: "captures" },
        { href: "/me/leave", label: "Leave", icon: "leave" },
        { href: "/me/requests", label: "Requests", icon: "approvals" },
        { href: "/me/assistant", label: "Assistant", icon: "assistant" },
      ],
    },
    {
      label: "Privacy",
      items: [
        { href: "/me/collected", label: "What is collected", icon: "collected", count: notifications.some((n) => n.id === "ack") ? 1 : undefined, countTone: "primary" },
        { href: "/me/devices", label: "Policy & devices", icon: "devices" },
        { href: "/me/download", label: "Desktop app", icon: "download" },
        { href: "/me/privacy", label: "Privacy requests", icon: "privacy" },
      ],
    },
  ], features, featureFor);

  return (
    <AppShell
      area="me"
      brandSubline="My workspace"
      groups={groups}
      org={orgOf(company)}
      orgs={companies.map(orgOf)}
      user={{ name: session.full_name, role: roleLabel(company), avatar: await myAvatar(supabase, session.profile?.avatar_path) }}
      notifications={notifications}
    >
      <MeetingAlerts companyId={C} userId={session.user_id} href="/me/meetings" meetings={meetings.filter((m) => m.joinUrl && m.endsAt > now).map((m) => ({ id: m.id, title: m.title, startsAt: m.startsAt, endsAt: m.endsAt, url: m.joinUrl! }))} />
      {children}
    </AppShell>
  );
}
