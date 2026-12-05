export function adminNav(active: string) {
  return [
    {
      title: "Overview",
      items: [
        { href: "/admin", label: "Dashboard", active: active === "overview" },
        { href: "/admin", label: "Live status", active: active === "live" },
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
        { href: "/admin/approvals", label: "Approvals", active: active === "approvals" },
        { href: "/admin/screenshots", label: "Screenshots", active: active === "screenshots" },
      ],
    },
    {
      title: "Administration",
      items: [{ href: "/admin/settings", label: "Settings", active: active === "settings" }],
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
        { href: "/manager/approvals", label: "Approvals", active: active === "approvals" },
      ],
    },
    {
      title: "Desktop",
      items: [{ href: "/download", label: "Download tracker", active: active === "download" }],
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
      { href: "/manager/approvals", label: "Team approvals", group: "Manager" },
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
      { href: "/admin/approvals", label: "Approvals", group: "Admin" },
      { href: "/admin/screenshots", label: "Screenshots", group: "Admin" },
      { href: "/admin/settings", label: "Settings", group: "Admin" },
      ...base,
    ];
  }
  return [
    { href: "/dashboard", label: "Dashboard", group: "My work" },
    { href: "/dashboard/timesheet", label: "Timesheet", group: "My work" },
    { href: "/dashboard/projects", label: "Projects", group: "My work" },
    ...base,
  ];
}
