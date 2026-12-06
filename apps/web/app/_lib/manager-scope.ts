import type { DreampulseServerClient } from "./supabase-server";

/** Membership IDs a manager can see: direct reports + team members where they are team manager. */
export async function managerScopedMembershipIds(
  service: DreampulseServerClient,
  organizationId: string,
  managerMembershipId: string,
): Promise<string[]> {
  const ids = new Set<string>([managerMembershipId]);

  const { data: reports } = await service
    .from("reporting_relationships")
    .select("report_membership_id")
    .eq("organization_id", organizationId)
    .eq("manager_membership_id", managerMembershipId);
  for (const row of reports || []) {
    if (row.report_membership_id) ids.add(row.report_membership_id);
  }

  const { data: teams } = await service
    .from("teams")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("manager_membership_id", managerMembershipId);
  const teamIds = (teams || []).map((t) => t.id);
  if (teamIds.length) {
    const { data: members } = await service
      .from("team_memberships")
      .select("membership_id")
      .in("team_id", teamIds);
    for (const row of members || []) {
      if (row.membership_id) ids.add(row.membership_id);
    }
  }

  return [...ids];
}
