import type { DreampulseServerClient } from "./supabase-server";
import { managerScopedMembershipIds } from "./manager-scope";
import type { OrgRole } from "./security";

export type AssistantContextPack = {
  asOf: string;
  day: string;
  role: string;
  organization?: { id: string; name: string };
  viewer?: {
    membershipId: string;
    fullName: string;
    email?: string;
    department?: string | null;
    title?: string | null;
  };
  attendanceToday?: {
    netWorkSeconds: number;
    breakSeconds: number;
    loggedSeconds: number;
    goalSeconds: number;
    openSession: boolean;
    liveStatus: string;
    sessionCount: number;
  };
  projects?: { code?: string; name: string; status?: string }[];
  leaveRequests?: {
    status: string;
    startsOn: string;
    endsOn: string;
    reason?: string;
  }[];
  policyFlags?: {
    versionLabel?: string;
    screenshotsEnabled: boolean;
    trackApplications: boolean;
    trackWebsites: boolean;
    retentionHours: number;
    idleAutoBreakSeconds?: number;
  };
  team?: {
    memberCount: number;
    liveByStatus: Record<string, number>;
    members: {
      fullName: string;
      liveStatus: string;
      netWorkSecondsToday: number;
      department?: string | null;
    }[];
    totalNetWorkSecondsToday: number;
    pendingApprovalsOpen: number;
  };
  org?: {
    activeHeadcount: number;
    liveByStatus: Record<string, number>;
    totalNetWorkSecondsToday: number;
    pendingApprovalsOpen: number;
    pendingApprovalsByType: Record<string, number>;
    topApps: { label: string; seconds: number }[];
    sampleLive: { fullName: string; liveStatus: string; department?: string | null }[];
  };
};

function first<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayBounds(day: string) {
  return { start: `${day}T00:00:00.000Z`, end: `${day}T23:59:59.999Z` };
}

function isAdminScope(role: string): boolean {
  return role === "superadmin" || role === "owner" || role === "admin";
}

export async function roleHasAssistantUse(
  db: DreampulseServerClient,
  role: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("role_permissions")
    .select("permission_key")
    .eq("role", role)
    .eq("permission_key", "assistant.use")
    .maybeSingle();
  if (!error && data?.permission_key) return true;
  return ["employee", "manager", "admin", "owner", "superadmin"].includes(role);
}

const PEER_PRIVATE_RE =
  /\b(hours?|timesheet|time\s*sheet|attendance|clock(?:ed)?\s*in|worked|screenshots?|net\s*work|time\s*card)\b/i;

/** Refuse employees asking about another member's private attendance data. */
export function employeePeerPrivateRefusal(
  question: string,
  role: string,
  viewerFullName: string,
  orgPeerNames: string[],
): string | null {
  if (role !== "employee") return null;
  if (!PEER_PRIVATE_RE.test(question)) return null;
  const q = question.toLowerCase();
  const self = viewerFullName.toLowerCase().trim();
  for (const raw of orgPeerNames) {
    const name = raw.trim();
    if (!name) continue;
    const lower = name.toLowerCase();
    if (lower === self) continue;
    const parts = lower.split(/\s+/).filter((p) => p.length >= 3);
    const matched =
      (lower.length >= 3 && q.includes(lower)) ||
      parts.some((part) => q.includes(part));
    if (matched) {
      return `I can only answer about your own attendance and timesheet. I can't share ${name}'s private work time or screenshots.`;
    }
  }
  return null;
}

export async function loadOrgPeerNamesForPrivacyCheck(
  db: DreampulseServerClient,
  organizationId: string,
): Promise<string[]> {
  const { data } = await db
    .from("organization_memberships")
    .select("profiles ( full_name )")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .limit(500);
  const names: string[] = [];
  for (const row of data || []) {
    const profile = first((row as { profiles?: { full_name?: string } | { full_name?: string }[] })
      .profiles);
    if (profile?.full_name) names.push(profile.full_name);
  }
  return names;
}

async function latestApprovedPolicy(db: DreampulseServerClient, organizationId: string) {
  const { data } = await db
    .from("policy_versions")
    .select(
      "version_label, screenshots_enabled, track_applications, track_websites, retention_hours, idle_auto_break_seconds, approved",
    )
    .eq("organization_id", organizationId)
    .eq("approved", true)
    .order("effective_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

async function employeePack(
  db: DreampulseServerClient,
  organizationId: string,
  membershipId: string,
  userId: string,
  day: string,
): Promise<Partial<AssistantContextPack>> {
  const bounds = dayBounds(day);
  const [{ data: profile }, { data: summary }, { data: sessions }, { data: live }, { data: assignments }, { data: leaves }] =
    await Promise.all([
      db
        .from("profiles")
        .select("full_name, email")
        .eq("id", userId)
        .maybeSingle(),
      db
        .from("daily_employee_summaries")
        .select("net_work_seconds, break_seconds, logged_seconds, goal_seconds, work_date")
        .eq("organization_id", organizationId)
        .eq("membership_id", membershipId)
        .eq("work_date", day)
        .maybeSingle(),
      db
        .from("attendance_sessions")
        .select("id, started_at, ended_at, state")
        .eq("organization_id", organizationId)
        .eq("membership_id", membershipId)
        .gte("started_at", bounds.start)
        .lte("started_at", bounds.end),
      db
        .from("member_live_status")
        .select("status, last_pulse_at")
        .eq("membership_id", membershipId)
        .maybeSingle(),
      db
        .from("project_assignments")
        .select("projects ( code, name, status )")
        .eq("organization_id", organizationId)
        .eq("membership_id", membershipId)
        .is("ends_at", null),
      db
        .from("leave_requests")
        .select("status, starts_on, ends_on, reason")
        .eq("organization_id", organizationId)
        .eq("membership_id", membershipId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const policy = await latestApprovedPolicy(db, organizationId);
  const projects = (assignments || [])
    .map((row) => {
      const p = first((row as { projects?: { code?: string; name: string; status?: string } | { code?: string; name: string; status?: string }[] }).projects);
      if (!p || p.status === "archived") return null;
      return { code: p.code, name: p.name, status: p.status };
    })
    .filter(Boolean) as AssistantContextPack["projects"];

  const openSession = (sessions || []).some((s) => !s.ended_at);

  return {
    viewer: {
      membershipId,
      fullName: profile?.full_name || "You",
      email: profile?.email,
    },
    attendanceToday: {
      netWorkSeconds: summary?.net_work_seconds ?? 0,
      breakSeconds: summary?.break_seconds ?? 0,
      loggedSeconds: summary?.logged_seconds ?? 0,
      goalSeconds: summary?.goal_seconds ?? 27000,
      openSession,
      liveStatus: live?.status || "offline",
      sessionCount: sessions?.length ?? 0,
    },
    projects,
    leaveRequests: (leaves || []).map((l) => ({
      status: l.status,
      startsOn: l.starts_on,
      endsOn: l.ends_on,
      reason: l.reason,
    })),
    policyFlags: policy
      ? {
          versionLabel: policy.version_label,
          screenshotsEnabled: Boolean(policy.screenshots_enabled),
          trackApplications: Boolean(policy.track_applications),
          trackWebsites: Boolean(policy.track_websites),
          retentionHours: policy.retention_hours ?? 168,
          idleAutoBreakSeconds: policy.idle_auto_break_seconds,
        }
      : undefined,
  };
}

async function managerPack(
  db: DreampulseServerClient,
  organizationId: string,
  membershipId: string,
  day: string,
): Promise<Partial<AssistantContextPack>> {
  const scoped = await managerScopedMembershipIds(db, organizationId, membershipId);

  const [{ data: members }, { data: summaries }, { data: approvals }] = await Promise.all([
    db
      .from("organization_memberships")
      .select("id, department, profiles ( full_name ), member_live_status ( status )")
      .eq("organization_id", organizationId)
      .in("id", scoped)
      .eq("is_active", true),
    db
      .from("daily_employee_summaries")
      .select("membership_id, net_work_seconds")
      .eq("organization_id", organizationId)
      .eq("work_date", day)
      .in("membership_id", scoped),
    db
      .from("approvals")
      .select("id, status, membership_id")
      .eq("organization_id", organizationId)
      .in("membership_id", scoped)
      .eq("status", "open"),
  ]);

  const secondsByMember = new Map<string, number>();
  for (const row of summaries || []) {
    secondsByMember.set(row.membership_id, row.net_work_seconds || 0);
  }

  const liveByStatus: Record<string, number> = {};
  const teamMembers: NonNullable<AssistantContextPack["team"]>["members"] = [];
  let totalNet = 0;

  for (const m of members || []) {
    const profile = first((m as { profiles?: { full_name?: string } | { full_name?: string }[] }).profiles);
    const live = first(
      (m as { member_live_status?: { status?: string } | { status?: string }[] }).member_live_status,
    );
    const status = live?.status || "offline";
    liveByStatus[status] = (liveByStatus[status] || 0) + 1;
    const net = secondsByMember.get(m.id) || 0;
    totalNet += net;
    teamMembers.push({
      fullName: profile?.full_name || "Unknown",
      liveStatus: status,
      netWorkSecondsToday: net,
      department: (m as { department?: string }).department,
    });
  }

  const policy = await latestApprovedPolicy(db, organizationId);

  return {
    team: {
      memberCount: teamMembers.length,
      liveByStatus,
      members: teamMembers,
      totalNetWorkSecondsToday: totalNet,
      pendingApprovalsOpen: approvals?.length ?? 0,
    },
    policyFlags: policy
      ? {
          versionLabel: policy.version_label,
          screenshotsEnabled: Boolean(policy.screenshots_enabled),
          trackApplications: Boolean(policy.track_applications),
          trackWebsites: Boolean(policy.track_websites),
          retentionHours: policy.retention_hours ?? 168,
        }
      : undefined,
    attendanceToday: {
      netWorkSeconds: secondsByMember.get(membershipId) ?? 0,
      breakSeconds: 0,
      loggedSeconds: 0,
      goalSeconds: 27000,
      openSession: false,
      liveStatus: (() => {
        const selfRow = (members || []).find((x) => x.id === membershipId);
        const live = selfRow
          ? first(
              (selfRow as { member_live_status?: { status?: string } | { status?: string }[] })
                .member_live_status,
            )
          : null;
        return live?.status || "offline";
      })(),
      sessionCount: 0,
    },
  };
}

async function adminPack(
  db: DreampulseServerClient,
  organizationId: string,
  day: string,
): Promise<Partial<AssistantContextPack>> {
  const [{ count: headcount }, { data: members }, { data: summaries }, { data: approvals }, { data: activity }] =
    await Promise.all([
      db
        .from("organization_memberships")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("is_active", true),
      db
        .from("organization_memberships")
        .select("department, profiles ( full_name ), member_live_status ( status )")
        .eq("organization_id", organizationId)
        .eq("is_active", true)
        .limit(200),
      db
        .from("daily_employee_summaries")
        .select("net_work_seconds")
        .eq("organization_id", organizationId)
        .eq("work_date", day),
      db
        .from("approvals")
        .select("id, status, approval_type")
        .eq("organization_id", organizationId)
        .eq("status", "open"),
      db
        .from("activity_buckets")
        .select("label, seconds, kind")
        .eq("organization_id", organizationId)
        .eq("day", day)
        .eq("kind", "app")
        .order("seconds", { ascending: false })
        .limit(100),
    ]);

  const liveByStatus: Record<string, number> = {};
  const sampleLive: NonNullable<AssistantContextPack["org"]>["sampleLive"] = [];
  for (const row of members || []) {
    const live = first(
      (row as { member_live_status?: { status?: string } | { status?: string }[] }).member_live_status,
    );
    const status = live?.status || "offline";
    liveByStatus[status] = (liveByStatus[status] || 0) + 1;
    if (sampleLive.length < 12) {
      const profile = first(
        (row as { profiles?: { full_name?: string } | { full_name?: string }[] }).profiles,
      );
      sampleLive.push({
        fullName: profile?.full_name || "Unknown",
        liveStatus: status,
        department: (row as { department?: string }).department,
      });
    }
  }

  const totalNet = (summaries || []).reduce((acc, r) => acc + (r.net_work_seconds || 0), 0);
  const byType: Record<string, number> = {};
  for (const a of approvals || []) {
    const t = a.approval_type || "other";
    byType[t] = (byType[t] || 0) + 1;
  }

  const byLabel = new Map<string, number>();
  for (const row of activity || []) {
    byLabel.set(row.label, (byLabel.get(row.label) || 0) + (row.seconds || 0));
  }
  const topApps = [...byLabel.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, seconds]) => ({ label, seconds }));

  const policy = await latestApprovedPolicy(db, organizationId);

  return {
    org: {
      activeHeadcount: headcount ?? 0,
      liveByStatus,
      totalNetWorkSecondsToday: totalNet,
      pendingApprovalsOpen: approvals?.length ?? 0,
      pendingApprovalsByType: byType,
      topApps,
      sampleLive,
    },
    policyFlags: policy
      ? {
          versionLabel: policy.version_label,
          screenshotsEnabled: Boolean(policy.screenshots_enabled),
          trackApplications: Boolean(policy.track_applications),
          trackWebsites: Boolean(policy.track_websites),
          retentionHours: policy.retention_hours ?? 168,
        }
      : undefined,
  };
}

export async function buildAssistantContextPack(opts: {
  db: DreampulseServerClient;
  organizationId: string;
  membershipId: string;
  userId: string;
  role: string;
  organizationName?: string;
}): Promise<AssistantContextPack> {
  const day = todayUtc();
  const role = opts.role;
  const base: AssistantContextPack = {
    asOf: new Date().toISOString(),
    day,
    role,
    organization: { id: opts.organizationId, name: opts.organizationName || "Organization" },
  };

  if (role === "employee" || role === "auditor") {
    const partial = await employeePack(
      opts.db,
      opts.organizationId,
      opts.membershipId,
      opts.userId,
      day,
    );
    return { ...base, ...partial };
  }

  if (role === "manager") {
    const partial = await managerPack(opts.db, opts.organizationId, opts.membershipId, day);
    const self = await employeePack(
      opts.db,
      opts.organizationId,
      opts.membershipId,
      opts.userId,
      day,
    );
    return {
      ...base,
      viewer: self.viewer,
      projects: self.projects,
      leaveRequests: self.leaveRequests,
      ...partial,
    };
  }

  if (isAdminScope(role)) {
    const partial = await adminPack(opts.db, opts.organizationId, day);
    return { ...base, ...partial };
  }

  const self = await employeePack(
    opts.db,
    opts.organizationId,
    opts.membershipId,
    opts.userId,
    day,
  );
  return { ...base, ...self };
}

export function contextPackJson(pack: AssistantContextPack): string {
  return JSON.stringify(pack, null, 2);
}

/** Fast path answers from the context pack (replaces hardcoded safeAnswers). */
export function answerFromContextPack(question: string, pack: AssistantContextPack): string | null {
  const q = question.toLowerCase();

  if (
    /\b(verified|net)\s*(hours?|work|time)\b/.test(q) ||
    (q.includes("hours") && (q.includes("today") || q.includes("verified")))
  ) {
    if (pack.role === "employee" && pack.attendanceToday) {
      const net = formatDuration(pack.attendanceToday.netWorkSeconds);
      const goal = formatDuration(pack.attendanceToday.goalSeconds);
      return `Your verified net work today (${pack.day}) is ${net} (goal ${goal}). Live status: ${pack.attendanceToday.liveStatus}. Source: daily_employee_summaries + open sessions for your membership.`;
    }
    if (pack.team) {
      const net = formatDuration(pack.team.totalNetWorkSecondsToday);
      return `Your team (${pack.team.memberCount} members) logged ${net} verified net work today (${pack.day}). Source: daily_employee_summaries for manager-scoped memberships.`;
    }
    if (pack.org) {
      const net = formatDuration(pack.org.totalNetWorkSecondsToday);
      return `Organization verified net work today (${pack.day}) is ${net} across ${pack.org.activeHeadcount} active seats. Source: daily_employee_summaries.`;
    }
  }

  if (q.includes("pending") && q.includes("approval")) {
    const open = pack.team?.pendingApprovalsOpen ?? pack.org?.pendingApprovalsOpen;
    if (open != null) {
      if (pack.org?.pendingApprovalsByType && Object.keys(pack.org.pendingApprovalsByType).length) {
        const parts = Object.entries(pack.org.pendingApprovalsByType)
          .map(([k, v]) => `${k}: ${v}`)
          .join(", ");
        return `There are ${open} open approvals (${parts}). Source: dreampulse.approvals status=open.`;
      }
      return `There are ${open} open approvals in your scope. Source: dreampulse.approvals status=open.`;
    }
  }

  if (q.includes("live") && (q.includes("pulse") || q.includes("status"))) {
    const live = pack.org?.liveByStatus ?? pack.team?.liveByStatus;
    if (live) {
      const parts = Object.entries(live)
        .map(([s, n]) => `${s}: ${n}`)
        .join(", ");
      return `Live status counts (${pack.day}): ${parts}. Source: member_live_status within your role scope.`;
    }
  }

  if ((q.includes("top") && q.includes("app")) || q.includes("application")) {
    const apps = pack.org?.topApps;
    if (apps?.length) {
      const lines = apps
        .slice(0, 5)
        .map((a) => `${a.label} (${formatDuration(a.seconds)})`)
        .join("; ");
      return `Top apps today (${pack.day}): ${lines}. Source: activity_buckets (aggregated).`;
    }
    if (pack.policyFlags && !pack.policyFlags.trackApplications) {
      return "App time tracking is off in the current approved policy (track_applications=false).";
    }
  }

  if (q.includes("screenshot") || q.includes("retention")) {
    if (pack.policyFlags) {
      const pf = pack.policyFlags;
      return `Policy ${pf.versionLabel || "current"}: screenshots ${pf.screenshotsEnabled ? "enabled" : "disabled"}, retention ${pf.retentionHours}h, app tracking ${pf.trackApplications ? "on" : "off"}, site tracking ${pf.trackWebsites ? "on" : "off"}.`;
    }
  }

  if (q.includes("leave") && pack.leaveRequests) {
    const open = pack.leaveRequests.filter((l) => l.status === "open");
    if (open.length === 0) {
      return `You have no open leave requests. ${pack.leaveRequests.length ? `Recent entries: ${pack.leaveRequests.length} on file.` : ""}`.trim();
    }
    const first = open[0];
    return `You have ${open.length} open leave request(s). Nearest: ${first.startsOn} → ${first.endsOn} (${first.status}).`;
  }

  return null;
}

export function normalizeOrgRole(role: string | null | undefined): OrgRole | null {
  const r = role || "";
  if (
    r === "superadmin" ||
    r === "owner" ||
    r === "admin" ||
    r === "manager" ||
    r === "employee" ||
    r === "auditor"
  ) {
    return r;
  }
  return null;
}