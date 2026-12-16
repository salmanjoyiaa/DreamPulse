import {
  Activity, BadgeCheck, BarChart3, Building2, CalendarClock, CalendarDays, Camera, CircleDollarSign, ClipboardCheck,
  Clock3, Sparkles, Database, Download, Eye, FileText, FolderKanban, Gauge, HardDrive, Inbox, KeyRound, LayoutDashboard, Laptop,
  ListChecks, Radio, Wallet, ScrollText, Settings, ShieldCheck, Sprout, Timer, Users, UsersRound, Video,
} from "lucide-react";
import type { NavIcon } from "./nav";

export const NAV_ICONS: Record<NavIcon, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard, live: Radio, people: Users, teams: UsersRound, attendance: CalendarClock, activity: Activity,
  captures: Camera, approvals: ClipboardCheck, leave: CalendarDays, projects: FolderKanban, shifts: Clock3,
  policies: ShieldCheck, devices: Laptop, reports: BarChart3, audit: ScrollText, settings: Settings, timesheet: Timer,
  privacy: KeyRound, collected: Eye, companies: Building2, revenue: CircleDollarSign, provisioning: Inbox, quotes: FileText, health: Gauge,
  storage: HardDrive, jobs: ListChecks, access: BadgeCheck, plans: FileText, seed: Sprout, requests: Database, download: Download, assistant: Sparkles, meetings: Video, payroll: Wallet,
};
