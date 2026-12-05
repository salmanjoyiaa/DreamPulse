import { NextResponse } from "next/server";
import { requireAuthedMembership } from "../../../_lib/admin-session";

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  if (auth.role !== "manager" && !["owner", "admin", "superadmin"].includes(auth.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: relationships } = await auth.service
    .from("reporting_relationships")
    .select("report_membership_id")
    .eq("organization_id", auth.organizationId)
    .eq("manager_membership_id", auth.membershipId);

  const { data: managedTeams } = await auth.service
    .from("teams")
    .select("id")
    .eq("organization_id", auth.organizationId)
    .eq("manager_membership_id", auth.membershipId);

  const teamIds = (managedTeams || []).map((t) => t.id);
  let teamMemberIds: string[] = [];
  if (teamIds.length) {
    const { data: tm } = await auth.service
      .from("team_memberships")
      .select("membership_id")
      .in("team_id", teamIds);
    teamMemberIds = (tm || []).map((r) => r.membership_id);
  }

  const reportIds = [
    ...new Set([
      ...(relationships || []).map((r) => r.report_membership_id),
      ...teamMemberIds,
    ]),
  ];

  if (!reportIds.length) {
    return NextResponse.json({ members: [], summary: { working: 0, onBreak: 0, offline: 0 } });
  }

  const { data: rows, error } = await auth.service
    .from("organization_memberships")
    .select(
      `
      id,
      role,
      department,
      profiles ( full_name, email ),
      member_live_status ( status, last_pulse_at )
    `,
    )
    .in("id", reportIds)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const members = (rows || []).map((row: any) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const live = Array.isArray(row.member_live_status)
      ? row.member_live_status[0]
      : row.member_live_status;
    return {
      membershipId: row.id,
      fullName: profile?.full_name || "Unknown",
      email: profile?.email || null,
      department: row.department,
      role: row.role,
      liveStatus: live?.status || "offline",
      lastPulseAt: live?.last_pulse_at || null,
    };
  });

  const summary = {
    working: members.filter((m) => m.liveStatus === "working").length,
    onBreak: members.filter((m) => m.liveStatus === "on_break" || m.liveStatus === "auto_break").length,
    offline: members.filter((m) => m.liveStatus === "offline" || m.liveStatus === "on_leave").length,
  };

  return NextResponse.json({ members, summary });
}
