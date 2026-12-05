export type PulseRow = {
  id: string;
  name: string;
  role?: string;
  status: "working" | "on_break" | "auto_break" | "offline";
  project: string;
  netToday: string;
};

export const pulseRows: PulseRow[] = [
  { id: "u1", name: "Amara Okafor", role: "manager", status: "working", project: "Check-in operations", netToday: "6h 12m" },
  { id: "u2", name: "Daniel Reyes", role: "employee", status: "working", project: "Guest messaging", netToday: "5h 48m" },
  { id: "u3", name: "Priya Nair", role: "admin", status: "on_break", project: "Owner reporting", netToday: "4h 55m" },
  { id: "u4", name: "Lucas Meyer", role: "employee", status: "auto_break", project: "Unassigned", netToday: "3h 41m" },
  { id: "u5", name: "Hana Sato", role: "employee", status: "offline", project: "Property onboarding", netToday: "0h 00m" },
  { id: "u6", name: "Aisha Khan", role: "owner", status: "working", project: "Executive oversight", netToday: "7h 02m" },
  { id: "u7", name: "Sofia Marin", role: "manager", status: "working", project: "Turnover coordination", netToday: "5h 22m" },
  { id: "u8", name: "Marcus Chen", role: "employee", status: "working", project: "Guest messaging", netToday: "4h 18m" },
  { id: "u9", name: "Elena Voss", role: "auditor", status: "on_break", project: "Compliance review", netToday: "3h 55m" },
  { id: "u10", name: "James Okonkwo", role: "employee", status: "working", project: "Maintenance tickets", netToday: "6h 05m" },
  { id: "u11", name: "Mia Laurent", role: "employee", status: "auto_break", project: "Housekeeping QA", netToday: "2h 48m" },
  { id: "u12", name: "Ryan Patel", role: "manager", status: "working", project: "Night shift prep", netToday: "5h 31m" },
  { id: "u13", name: "Nina Kowalski", role: "employee", status: "offline", project: "Training modules", netToday: "0h 00m" },
  { id: "u14", name: "Omar Hassan", role: "employee", status: "working", project: "Check-in operations", netToday: "4h 44m" },
  { id: "u15", name: "Chloe Bennett", role: "admin", status: "working", project: "Payroll export", netToday: "5h 59m" },
  { id: "u16", name: "Victor Silva", role: "employee", status: "on_break", project: "Guest messaging", netToday: "3h 12m" },
  { id: "u17", name: "Yuki Tanaka", role: "employee", status: "working", project: "Property onboarding", netToday: "4h 07m" },
  { id: "u18", name: "Fatima Al-Rashid", role: "manager", status: "working", project: "Owner reporting", netToday: "6h 28m" },
  { id: "u19", name: "Noah Fischer", role: "employee", status: "auto_break", project: "Unassigned", netToday: "1h 55m" },
  { id: "u20", name: "Isabella Rossi", role: "employee", status: "offline", project: "Guest messaging", netToday: "0h 00m" },
  { id: "u21", name: "David Kim", role: "employee", status: "working", project: "Smart lock rollout", netToday: "5h 15m" },
  { id: "u22", name: "Grace Mbeki", role: "auditor", status: "working", project: "Audit sampling", netToday: "4h 33m" },
  { id: "u23", name: "Leo Martins", role: "employee", status: "on_break", project: "Maintenance tickets", netToday: "3h 40m" },
  { id: "u24", name: "Anya Petrov", role: "employee", status: "working", project: "Housekeeping QA", netToday: "5h 08m" },
  { id: "u25", name: "Sam Wright", role: "superadmin", status: "working", project: "Platform health", netToday: "6h 45m" },
  { id: "u26", name: "Zara Iqbal", role: "employee", status: "offline", project: "Check-in operations", netToday: "0h 00m" },
  { id: "u27", name: "Ethan Brooks", role: "employee", status: "working", project: "Guest messaging", netToday: "4h 52m" },
];

export const kpis = {
  activeTenants: 12,
  liveMembers: 47,
  clockedIn: "34/47",
  netHoursToday: "212h 40m",
};

export type ApprovalItem = {
  id: string;
  member: string;
  type: "time_correction" | "leave" | "enrollment";
  detail: string;
  status: "open" | "approved" | "rejected";
};

export const defaultApprovals: ApprovalItem[] = [
  { id: "a1", member: "Amara Okafor", type: "time_correction", detail: "Missed clock-out · Thu 3 Dec", status: "open" },
  { id: "a2", member: "Daniel Reyes", type: "leave", detail: "9-11 Dec · 3 days", status: "open" },
  { id: "a3", member: "Priya Nair", type: "time_correction", detail: "45 min on Guest messaging", status: "open" },
  { id: "a4", member: "Sofia Marin", type: "enrollment", detail: "MacBook Air · personal", status: "open" },
];