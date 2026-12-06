export function adminNav(active: string) {
  return [
    {
      title: "Overview",
      items: [
        { href: "/admin", label: "Dashboard", active: active === "overview" },
        { href: "/admin#live", label: "Live status", active: active === "live" },
      ],
    },
    {
      title: "Team",
      items: [
        { href: "/admin/people", label: "People", active: active === "people" },
        { href: "/admin/departments", label: "Departments", active: active === "departments" },
        { href: "/admin/teams", label: "Teams", active: active === "teams" },
      ],
    },
    {
      title: "Workforce",
      items: [
        { href: "/admin/attendance", label: "Attendance", active: active === "attendance" },
        { href: "/admin/shifts", label: "Shifts", active: active === "shifts" },
        { href: "/admin/leave", label: "Leave", active: active === "leave" },
        { href: "/admin/approvals", label: "Approvals", active: active === "approvals" },
      ],
    },
    {
      title: "Activity",
      items: [
        { href: "/admin/screenshots", label: "Screenshots", active: active === "screenshots" },
        { href: "/admin/activity", label: "Activity", active: active === "activity" },
      ],
    },
    {
      title: "Projects",
      items: [{ href: "/admin/projects", label: "Projects", active: active === "projects" }],
    },
    {
      title: "Reports",
      items: [{ href: "/admin/reports", label: "Reports", active: active === "reports" }],
    },
    {
      title: "Administration",
      items: [
        { href: "/admin/policies", label: "Policies", active: active === "policies" },
        { href: "/admin/audit", label: "Security & audit", active: active === "audit" },
        { href: "/admin/settings", label: "Settings", active: active === "settings" },
      ],
    },
  ];
}

export function employeeNav(active: string) {
  return [
    {
      title: "My work",
      items: [
        { href: "/dashboard", label: "Dashboard", active: active === "dashboard" },
        { href: "/dashboard/timesheet", label: "Timesheet", active: active === "timesheet" },
        { href: "/dashboard/projects", label: "Projects", active: active === "projects" },
        { href: "/dashboard/captures", label: "My captures", active: active === "captures" },
        { href: "/dashboard/leave", label: "Leave", active: active === "leave" },
      ],
    },
    {
      title: "Privacy",
      items: [
        { href: "/dashboard/privacy", label: "What is collected", active: active === "privacy" },
        { href: "/dashboard/policy", label: "Policy & devices", active: active === "policy" },
      ],
    },
    {
      title: "Desktop",
      items: [{ href: "/download", label: "Download tracker", active: active === "download" }],
    },
  ];
}

export function managerNav(active: string) {
  return [
    {
      title: "My team",
      items: [
        { href: "/manager", label: "Live status", active: active === "overview" },
        { href: "/manager/attendance", label: "Attendance", active: active === "attendance" },
        { href: "/manager/approvals", label: "Approvals", active: active === "approvals" },
        { href: "/manager/screenshots", label: "Screenshots", active: active === "screenshots" },
      ],
    },
    {
      title: "Desktop",
      items: [{ href: "/download", label: "Download tracker", active: active === "download" }],
    },
  ];
}

export function platformNav(active: string) {
  return [
    {
      title: "Platform",
      items: [
        { href: "/platform", label: "Overview", active: active === "overview" },
        { href: "/platform/tenants", label: "Tenants", active: active === "tenants" },
        { href: "/platform/requests", label: "Provisioning", active: active === "requests" },
      ],
    },
    {
      title: "Operations",
      items: [
        { href: "/platform/health", label: "System health", active: active === "health" },
        { href: "/platform/jobs", label: "Jobs & retention", active: active === "jobs" },
        { href: "/platform/storage", label: "Storage", active: active === "storage" },
      ],
    },
    {
      title: "Security",
      items: [
        { href: "/platform/audit", label: "Audit log", active: active === "audit" },
      ],
    },
    {
      title: "Business",
      items: [
        { href: "/platform/plans", label: "Plans & usage", active: active === "plans" },
        { href: "/platform/settings", label: "Settings", active: active === "settings" },
      ],
    },
  ];
}

export type CommandItem = { href: string; label: string; group: string };

export function commandsForRole(role: string | null | undefined): CommandItem[] {
  const base: CommandItem[] = [
    { href: "/download", label: "Download tracker", group: "Desktop" },
    { href: "/pricing", label: "Pricing", group: "Marketing" },
  ];
  if (role === "manager") {
    return [
      { href: "/manager", label: "Manager live status", group: "Manager" },
      { href: "/manager/attendance", label: "Team attendance", group: "Manager" },
      { href: "/manager/approvals", label: "Team approvals", group: "Manager" },
      { href: "/manager/screenshots", label: "Team screenshots", group: "Manager" },
      { href: "/dashboard", label: "My dashboard", group: "My work" },
      ...base,
    ];
  }
  if (role === "owner" || role === "admin" || role === "superadmin") {
    return [
      { href: "/admin", label: "Admin overview", group: "Admin" },
      { href: "/admin/people", label: "People", group: "Admin" },
      { href: "/admin/departments", label: "Departments", group: "Admin" },
      { href: "/admin/teams", label: "Teams", group: "Admin" },
      { href: "/admin/attendance", label: "Attendance", group: "Admin" },
      { href: "/admin/shifts", label: "Shifts", group: "Admin" },
      { href: "/admin/leave", label: "Leave", group: "Admin" },
      { href: "/admin/projects", label: "Projects", group: "Admin" },
      { href: "/admin/screenshots", label: "Screenshots", group: "Admin" },
      { href: "/admin/policies", label: "Policies", group: "Admin" },
      { href: "/admin/reports", label: "Reports", group: "Admin" },
      { href: "/admin/settings", label: "Settings", group: "Admin" },
      { href: "/platform", label: "Platform console", group: "Platform" },
      ...base,
    ];
  }
  return [
    { href: "/dashboard", label: "Dashboard", group: "My work" },
    { href: "/dashboard/timesheet", label: "Timesheet", group: "My work" },
    { href: "/dashboard/projects", label: "Projects", group: "My work" },
    { href: "/dashboard/captures", label: "My captures", group: "My work" },
    { href: "/dashboard/leave", label: "Leave", group: "My work" },
    ...base,
  ];
}
