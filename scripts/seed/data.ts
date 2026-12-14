/**
 * Demo dataset. Names, tenants and numbers come from the design references.
 * Everything here is synthetic: no real people, no real screenshots.
 */

export const DEMO_DOMAIN = "dreamstays.example";

export type PlanId = "basic" | "pro" | "enterprise";

export type Tenant = {
  slug: string;
  name: string;
  plan: PlanId;
  seats: number;
  members: number;
  owner: string;
  status: "active" | "onboarding";
  mfa: boolean;
  policy: "active" | "pending" | "off";
  monthsOld: number;
};

/** Other tenants on the platform (Dream Stays is built separately in detail). */
export const TENANTS: Tenant[] = [
  { slug: "northwind-hospitality", name: "Northwind Hospitality", plan: "enterprise", seats: 260, members: 212, owner: "Aisha Rahman", status: "active", mfa: true, policy: "off", monthsOld: 11 },
  { slug: "harbor-key-rentals", name: "Harbor & Key Rentals", plan: "enterprise", seats: 190, members: 156, owner: "Marcus Hale", status: "active", mfa: true, policy: "active", monthsOld: 10 },
  { slug: "meridian-suites", name: "Meridian Suites", plan: "pro", seats: 170, members: 138, owner: "Lena Fischer", status: "active", mfa: true, policy: "active", monthsOld: 9 },
  { slug: "alder-co-living", name: "Alder Co-living", plan: "pro", seats: 80, members: 64, owner: "Omar Haddad", status: "active", mfa: true, policy: "pending", monthsOld: 8 },
  { slug: "foxglove-rentals", name: "Foxglove Rentals", plan: "pro", seats: 75, members: 58, owner: "Grace Liu", status: "active", mfa: true, policy: "active", monthsOld: 7 },
  { slug: "ledger-house", name: "Ledger House", plan: "pro", seats: 55, members: 41, owner: "Tom Ruiz", status: "active", mfa: true, policy: "off", monthsOld: 6 },
  { slug: "orchard-lofts", name: "Orchard Lofts", plan: "basic", seats: 35, members: 26, owner: "Ivy Chen", status: "active", mfa: true, policy: "off", monthsOld: 5 },
  { slug: "skyline-stays", name: "Skyline Stays", plan: "basic", seats: 30, members: 22, owner: "Noel Park", status: "onboarding", mfa: false, policy: "off", monthsOld: 0 },
  { slug: "birch-pine-hotels", name: "Birch & Pine Hotels", plan: "basic", seats: 25, members: 18, owner: "Sara Dube", status: "active", mfa: true, policy: "off", monthsOld: 3 },
  { slug: "tidewater-inn", name: "Tidewater Inn", plan: "basic", seats: 25, members: 15, owner: "Ben Okoro", status: "active", mfa: true, policy: "off", monthsOld: 2 },
  { slug: "juniper-stays", name: "Juniper Stays", plan: "basic", seats: 20, members: 12, owner: "Yuki Mori", status: "active", mfa: true, policy: "off", monthsOld: 1 },
];

export const DEPARTMENTS = ["Front desk", "Guest support", "Housekeeping", "Maintenance", "Finance & ops", "Reservations"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export type ShiftKey = "day" | "early" | "late" | "res" | "mid" | "dayplus";
export const SHIFTS: Record<ShiftKey, { name: string; start: string; end: string; breakMin: number }> = {
  day: { name: "Day", start: "09:00", end: "17:30", breakMin: 60 },
  early: { name: "Early", start: "07:00", end: "15:30", breakMin: 60 },
  late: { name: "Late", start: "15:00", end: "23:30", breakMin: 60 },
  res: { name: "Reservations", start: "10:00", end: "18:30", breakMin: 60 },
  mid: { name: "Mid", start: "08:30", end: "17:00", breakMin: 60 },
  dayplus: { name: "Day+", start: "09:30", end: "18:00", breakMin: 60 },
};

export type ProjectKey = "GM" | "CO" | "CM" | "OR" | "PO" | "MP";
export const PROJECTS: Record<ProjectKey, { name: string; color: string; /** budget: hours per month */ budget: number; owner: string; team: string; status: "active" }> = {
  GM: { name: "Guest messaging", color: "#FA6436", budget: 2000, owner: "Aisha Khan", team: "Guest experience", status: "active" },
  CO: { name: "Check-in operations", color: "#FAAC36", budget: 1800, owner: "Marcus Hale", team: "Front desk team", status: "active" },
  CM: { name: "Channel manager sync", color: "#C8673D", budget: 1200, owner: "Lena Fischer", team: "Reservations desk", status: "active" },
  OR: { name: "Owner reporting", color: "#E8527A", budget: 700, owner: "Aisha Khan", team: "Weekend cover", status: "active" },
  PO: { name: "Property onboarding", color: "#E3CFAE", budget: 1800, owner: "Omar Haddad", team: "Housekeeping crew", status: "active" },
  MP: { name: "Maintenance planning", color: "#A78BFA", budget: 1000, owner: "Grace Liu", team: "Maintenance on-call", status: "active" },
};

export type Person = {
  name: string;
  username: string;
  dept: Department;
  role: "admin" | "employee";
  owner?: boolean;
  title: string;
  shift: ShiftKey;
  projects: ProjectKey[];
  os: "macos" | "windows" | "linux";
  device: string;
  /** today's scripted state for the live board */
  today?: "working" | "on_break" | "auto_break" | "not_started" | "on_leave" | "offline";
  lateBy?: number;
};

/** The people named in the designs, with the roles, shifts and states the designs show. */
export const NAMED: Person[] = [
  { name: "Aisha Khan", username: "aisha.khan", dept: "Finance & ops", role: "admin", owner: true, title: "Owner", shift: "day", projects: ["GM", "OR"], os: "macos", device: "MacBook Pro 16", today: "working" },
  { name: "Daniel Reyes", username: "daniel.reyes", dept: "Guest support", role: "employee", title: "Guest support", shift: "day", projects: ["GM", "CO", "OR"], os: "macos", device: "MacBook Pro 14", today: "working" },
  { name: "Idris Bello", username: "idris.bello", dept: "Guest support", role: "employee", title: "Team lead", shift: "dayplus", projects: ["GM", "CO"], os: "windows", device: "Dell Latitude 7440", today: "working" },
  { name: "Amara Okafor", username: "amara.okafor", dept: "Front desk", role: "employee", title: "Front desk", shift: "day", projects: ["CO", "GM"], os: "windows", device: "ThinkPad T14", today: "working" },
  { name: "Mei Lin Chen", username: "meilin.chen", dept: "Reservations", role: "employee", title: "Reservations", shift: "res", projects: ["CM", "PO"], os: "macos", device: "MacBook Air 13", today: "working" },
  { name: "Sofia Marín", username: "sofia.marin", dept: "Reservations", role: "employee", title: "Reservations", shift: "mid", projects: ["CM", "GM"], os: "macos", device: "MacBook Air", today: "working" },
  { name: "Noor Hadid", username: "noor.hadid", dept: "Housekeeping", role: "employee", title: "Team lead", shift: "early", projects: ["PO"], os: "windows", device: "HP EliteBook 840", today: "working", lateBy: 9 },
  { name: "Hana Sato", username: "hana.sato", dept: "Housekeeping", role: "employee", title: "Housekeeping", shift: "late", projects: ["PO"], os: "windows", device: "Surface Laptop", today: "not_started" },
  { name: "Tomás Barros", username: "tomas.barros", dept: "Front desk", role: "employee", title: "Front desk", shift: "day", projects: ["CO"], os: "windows", device: "ThinkPad E14", today: "on_leave" },
  { name: "Priya Nair", username: "priya.nair", dept: "Finance & ops", role: "employee", title: "Finance analyst", shift: "day", projects: ["OR", "GM"], os: "windows", device: "Dell XPS 15", today: "on_break" },
  { name: "Lucas Meyer", username: "lucas.meyer", dept: "Maintenance", role: "employee", title: "Maintenance", shift: "day", projects: ["MP"], os: "linux", device: "XPS 13", today: "auto_break", lateBy: 12 },
  { name: "Carlos Vega", username: "carlos.vega", dept: "Front desk", role: "employee", title: "Front desk", shift: "day", projects: ["CO"], os: "windows", device: "ThinkPad T14s", today: "working" },
  { name: "Ife Adeyemi", username: "ife.adeyemi", dept: "Guest support", role: "employee", title: "Guest support", shift: "day", projects: ["GM"], os: "macos", device: "MacBook Air 15", today: "working" },
  { name: "Marcus Hale", username: "marcus.hale", dept: "Front desk", role: "admin", title: "Operations manager", shift: "mid", projects: ["CO", "GM"], os: "macos", device: "MacBook Pro 14", today: "working" },
  { name: "Lena Fischer", username: "lena.fischer", dept: "Reservations", role: "employee", title: "Revenue manager", shift: "res", projects: ["CM", "OR"], os: "macos", device: "MacBook Pro 14", today: "working" },
  { name: "Omar Haddad", username: "omar.haddad", dept: "Housekeeping", role: "employee", title: "Onboarding lead", shift: "early", projects: ["PO"], os: "windows", device: "Surface Pro", today: "working" },
  { name: "Grace Liu", username: "grace.liu", dept: "Maintenance", role: "employee", title: "Maintenance lead", shift: "early", projects: ["MP", "PO"], os: "linux", device: "Framework 13", today: "working" },
];

export const FIRST = [
  "Adele", "Bruno", "Chiara", "Dmitri", "Elif", "Farah", "Gabriel", "Hiro", "Ines", "Jonas", "Kemi", "Luca", "Maya", "Nikolai",
  "Olga", "Pablo", "Quinn", "Rosa", "Samir", "Tara", "Umar", "Vera", "Wen", "Ximena", "Yara", "Zane", "Aiden", "Bea", "Cyrus",
  "Dalia", "Emre", "Fiona", "Goran", "Hira", "Ivan", "Jade", "Kofi", "Leila", "Mateo", "Nadia", "Oscar", "Paloma", "Rafael",
  "Selin", "Theo", "Uma", "Viktor", "Willa", "Yusuf", "Zara", "Anouk", "Bilal", "Clara", "Dev", "Esme", "Felix", "Gia", "Hugo",
];
export const LAST = [
  "Adams", "Bauer", "Costa", "Dubois", "Eriksen", "Ferreira", "Garcia", "Hansen", "Ito", "Jansen", "Kaur", "Lopez", "Moreau",
  "Novak", "Osei", "Petrov", "Quintero", "Rossi", "Silva", "Tanaka", "Usman", "Varga", "Wagner", "Xu", "Yilmaz", "Zielinski",
  "Ahmed", "Brennan", "Castillo", "Duarte", "Engel", "Fontaine", "Greco", "Holm", "Iqbal", "Jovanovic", "Kowalski", "Lindqvist",
  "Mensah", "Nakamura", "Ortiz", "Park", "Quinn", "Ramos", "Sato", "Teixeira", "Ueda", "Vidal", "Walsh", "Young",
];

export const APPS: { name: string; category: "work" | "neutral" | "unclassified"; weight: number }[] = [
  { name: "Google Chrome", category: "work", weight: 37 },
  { name: "Slack", category: "work", weight: 15 },
  { name: "PMS desktop", category: "work", weight: 12 },
  { name: "Microsoft Excel", category: "work", weight: 9 },
  { name: "Notion", category: "work", weight: 8 },
  { name: "Zoom", category: "work", weight: 7 },
  { name: "Spotify", category: "neutral", weight: 4 },
  { name: "Unknown utilities", category: "unclassified", weight: 3 },
  { name: "Outlook", category: "work", weight: 5 },
];

export const SITES: { domain: string; weight: number }[] = [
  { domain: "inbox.dreamstays.example", weight: 35 },
  { domain: "mail.google.com", weight: 22 },
  { domain: "docs.google.com", weight: 14 },
  { domain: "extranet.booking.com", weight: 10 },
  { domain: "app.slack.com", weight: 7 },
  { domain: "airbnb.com", weight: 5 },
  { domain: "maps.google.com", weight: 4 },
  { domain: "calendar.google.com", weight: 3 },
];

export const TIMEZONE_CANDIDATES = [
  "Pacific/Honolulu", "America/Anchorage", "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York",
  "America/Halifax", "America/Sao_Paulo", "Atlantic/Azores", "Europe/London", "Europe/Berlin", "Europe/Athens",
  "Europe/Istanbul", "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata", "Asia/Dhaka", "Asia/Bangkok", "Asia/Singapore",
  "Asia/Tokyo", "Australia/Brisbane", "Pacific/Noumea", "Pacific/Auckland",
];
