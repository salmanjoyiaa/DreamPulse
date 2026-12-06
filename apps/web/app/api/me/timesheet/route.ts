import { NextResponse } from "next/server";
import { requireAuthedMembership } from "../../../_lib/admin-session";

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const since = new Date();
  since.setDate(since.getDate() - 14);

  const { data, error } = await auth.service
    .from("attendance_sessions")
    .select("id, started_at, ended_at, status, state, project_id, projects(name)")
    .eq("organization_id", auth.organizationId)
    .eq("membership_id", auth.membershipId)
    .gte("started_at", since.toISOString())
    .order("started_at", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const sessions = (data || []).map((row: any) => {
    const project = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    return {
      id: row.id,
      started_at: row.started_at,
      ended_at: row.ended_at,
      status: row.status || row.state,
      state: row.state,
      projectName: project?.name || null,
    };
  });

  return NextResponse.json({ sessions });
}
