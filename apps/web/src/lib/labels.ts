/** Human labels for stored enum values, shared by every page. */
export const ATTENDANCE_LABEL: Record<string, string> = {
  complete: "Complete",
  in_progress: "In progress",
  missing_clock_out: "Missing clock-out",
  absent: "Absent",
  leave: "Leave",
  off: "Day off",
};

export const LIVE_LABEL: Record<string, string> = {
  working: "Working",
  on_break: "On break",
  auto_break: "Auto-break",
  idle: "Paused",
  not_started: "Not started",
  on_leave: "On leave",
  offline: "Offline",
};

export const REQUEST_LABEL: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
};

export const CORRECTION_LABEL: Record<string, string> = {
  missing_clock_out: "Missing clock-out",
  add_time: "Add time",
  change_project: "Change project",
  overtime: "Overtime",
};

export const PRIVACY_LABEL: Record<string, string> = {
  capture_delete: "Delete a capture",
  data_export: "Export my data",
  data_delete: "Delete my data",
};

const ACTION_LABEL: Record<string, string> = {
  "capture.view": "Viewed a capture",
  "capture.flag": "Flagged a capture",
  "capture.unflag": "Removed a flag",
  "capture.delete": "Deleted a capture",
  "company.create": "Created the company",
  "company.provision": "Provisioned a company",
  "company.features": "Changed features",
  "company.plan_change": "Changed the plan",
  "correction.request": "Requested a correction",
  "correction.approve": "Approved a correction",
  "correction.decline": "Declined a correction",
  "device.enroll": "Enrolled a device",
  "device.approve": "Approved a device",
  "device.revoke": "Revoked a device",
  "job.run": "Ran a job",
  "leave.request": "Requested leave",
  "leave.request_emergency": "Requested emergency leave",
  "leave.approve": "Approved leave",
  "leave.decline": "Declined leave",
  "meeting.create": "Created a meeting",
  "meeting.update": "Changed a meeting",
  "meeting.cancel": "Cancelled a meeting",
  "member.admin_add": "Added an admin",
  "member.create": "Created an employee",
  "member.delete": "Deleted an employee",
  "member.password_reset": "Reset a password",
  "platform.admin_grant": "Granted super admin",
  "platform.admin_revoke": "Revoked super admin",
  "platform.settings": "Changed platform settings",
  "policy.acknowledge": "Accepted a policy",
  "policy.approve": "Approved a policy",
  "policy.reject": "Sent a policy back",
  "policy.submit": "Submitted a policy",
  "policy.withdraw": "Withdrew a policy",
  "privacy.request": "Made a privacy request",
  "privacy.approve": "Approved a privacy request",
  "privacy.decline": "Declined a privacy request",
  "project.delete": "Deleted a project",
  "quote.update": "Updated a quotation",
  "report.export": "Exported a report",
  "request.cancel": "Cancelled a request",
  "retention.run": "Ran retention",
  "seed.load": "Loaded demo data",
  "seed.delete": "Deleted demo data",
  "swap.request": "Requested a shift swap",
  "swap.approve": "Approved a shift swap",
  "swap.decline": "Declined a shift swap",
};

/** "capture.view" -> "Viewed a capture"; unknown actions stay readable. */
export function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? title(action.replace(/\./g, " "));
}

const OS_LABEL: Record<string, string> = { macos: "macOS", windows: "Windows", linux: "Linux" };
export const osLabel = (os: string) => OS_LABEL[os] ?? title(os);

export function title(s: string): string {
  return s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export function fmtDate(ymd: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
}

export function fmtDateTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}
