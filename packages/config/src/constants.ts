/** Product-wide constants shared by web, desktop, scripts and tests. */

export const ROLES = ["super_admin", "admin", "employee"] as const;
export type Role = (typeof ROLES)[number];

export const MEMBERSHIP_ROLES = ["admin", "employee"] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PLAN_IDS = ["basic", "pro", "enterprise"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const PLANS: Record<PlanId, { name: string; pricePerSeat: number; summary: string }> = {
  basic: { name: "Basic", pricePerSeat: 4, summary: "Attendance, breaks, leave" },
  pro: { name: "Pro", pricePerSeat: 9, summary: "+ shifts, projects, screenshots" },
  enterprise: { name: "Enterprise", pricePerSeat: 15, summary: "+ payroll, audit export, SSO" },
};

/** Plan feature ids (dreampulse.plans.features) to labels. `roadmap` features are sold as coming, not available. */
export const PLAN_FEATURES: Record<string, { label: string; roadmap?: boolean }> = {
  attendance: { label: "Clock in and out from the desktop app" },
  breaks: { label: "Breaks and automatic idle breaks" },
  leave: { label: "Leave requests, balances and holidays" },
  basic_reports: { label: "Timesheet and attendance exports" },
  shifts: { label: "Shifts, lateness and shift swaps" },
  projects: { label: "Projects, budgets and project time" },
  screenshots: { label: "Screenshots while clocked in" },
  activity: { label: "App and website activity" },
  approvals: { label: "Time corrections and approvals" },
  advanced_reports: { label: "Project and payroll reports" },
  payroll: { label: "Payroll: pay rates, overtime, pay runs and payslips" },
  audit_export: { label: "Audit log export" },
  sso: { label: "Single sign-on (SAML)", roadmap: true },
  api: { label: "REST API and webhooks", roadmap: true },
};

export const TIME_ENTRY_KINDS = ["work", "break", "auto_break", "idle"] as const;
export type TimeEntryKind = (typeof TIME_ENTRY_KINDS)[number];

export const LIVE_STATUSES = [
  "working",
  "on_break",
  "auto_break",
  "idle",
  "not_started",
  "offline",
  "on_leave",
] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];

export const LIVE_STATUS_LABEL: Record<LiveStatus, string> = {
  working: "Working",
  on_break: "On break",
  auto_break: "Auto-break",
  idle: "Idle",
  not_started: "Not started",
  offline: "Offline",
  on_leave: "On leave",
};

export const REQUEST_STATUSES = ["pending", "approved", "declined", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const CAPTURE_INTERVALS = [1, 5, 10, 15] as const;
export const SKIP_REASONS = ["private_window", "outside_work_window", "on_break", "paused"] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  private_window: "Skipped · private window",
  outside_work_window: "Skipped · outside work window",
  on_break: "Skipped · on break",
  paused: "Skipped · paused",
};

/** Policy defaults. The designs and the product rules both use these values. */
export const POLICY_DEFAULTS = {
  idleWarningSeconds: 240,
  autoBreakSeconds: 300,
  captureIntervalMinutes: 5,
  retentionDays: 7,
  heartbeatSeconds: 60,
} as const;

/** Data that is never collected. Shown on the "What is collected" page and the marketing site. */
export const NEVER_COLLECTED = [
  "Keystrokes or typed text",
  "Clipboard contents",
  "Microphone or camera",
  "Full URLs, page titles or browsing history",
  "Anything outside your work window or while you are on a break",
  "Private windows (banking, password managers, incognito)",
] as const;

export const CAPTURE_URL_TTL_SECONDS = 60;
export const AUDIT_REASON_MIN_LENGTH = 8;
