export type NavIcon =
  | "dashboard" | "live" | "people" | "teams" | "attendance" | "activity" | "captures" | "approvals" | "leave"
  | "projects" | "shifts" | "policies" | "devices" | "reports" | "audit" | "settings" | "timesheet" | "privacy"
  | "collected" | "companies" | "revenue" | "provisioning" | "health" | "storage" | "jobs" | "access" | "plans"
  | "seed" | "requests" | "download" | "assistant" | "quotes" | "meetings" | "payroll";

export type NavItem = { href: string; label: string; icon: NavIcon; count?: number; countTone?: "neutral" | "primary"; exact?: boolean };
export type NavGroup = { label: string; items: NavItem[] };
