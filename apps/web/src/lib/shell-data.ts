import "server-only";
import { initials } from "@dreampulse/core";
import type { MembershipContext } from "@dreampulse/db";
import type { ShellOrg } from "@/components/shell/app-shell";

export function orgOf(m: MembershipContext): ShellOrg {
  return { id: m.company_id, name: m.company_name, initials: initials(m.company_name), subline: m.department ?? m.title ?? undefined };
}

export function roleLabel(m: MembershipContext): string {
  if (m.role === "admin") return m.is_owner ? "Owner · Admin" : "Admin";
  return m.title ?? "Employee";
}

/** Drops nav items whose route needs a feature the company does not have, and empty groups. */
export function withFeatures<G extends { items: { href: string }[] }>(groups: G[], features: Set<string>, featureFor: (path: string) => string | undefined): G[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => { const f = featureFor(i.href); return !f || features.has(f); }) }))
    .filter((g) => g.items.length);
}
