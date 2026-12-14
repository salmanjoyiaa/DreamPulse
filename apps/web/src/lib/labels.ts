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

export function title(s: string): string {
  return s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export function fmtDate(ymd: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
}

export function fmtDateTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}
