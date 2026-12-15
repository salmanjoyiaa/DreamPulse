import "server-only";
import type { DreamPulseClient } from "@dreampulse/db";

export type SetupStep = { id: string; title: string; detail: string; href: string; done: boolean };

/** First-run checklist for a new company. Returns null once every step is done. */
export async function loadSetup(sb: DreamPulseClient, companyId: string): Promise<SetupStep[] | null> {
  const head = { count: "exact" as const, head: true };
  const [people, projects, shifts, policy, devices] = await Promise.all([
    sb.from("memberships").select("id", head).eq("company_id", companyId).eq("status", "active"),
    sb.from("projects").select("id", head).eq("company_id", companyId),
    sb.from("shifts").select("id", head).eq("company_id", companyId),
    sb.from("capture_policies").select("id", head).eq("company_id", companyId).eq("status", "active"),
    sb.from("devices").select("id", head).eq("company_id", companyId).neq("status", "revoked"),
  ]);
  const steps: SetupStep[] = [
    { id: "people", title: "Add your first employee", detail: "Create a login or send an invite by email.", href: "/app/people?new=1", done: (people.count ?? 0) > 1 },
    { id: "projects", title: "Create a project", detail: "So time can be logged to real work.", href: "/app/projects", done: (projects.count ?? 0) > 0 },
    { id: "shifts", title: "Set up shifts", detail: "Needed for on-time arrivals and coverage.", href: "/app/shifts", done: (shifts.count ?? 0) > 0 },
    { id: "policy", title: "Publish a capture policy", detail: "Choose what the desktop app may record.", href: "/app/policies", done: (policy.count ?? 0) > 0 },
    { id: "devices", title: "Connect a computer", detail: "Install the desktop app and sign in.", href: "/app/download", done: (devices.count ?? 0) > 0 },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
