import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { managerScopedMembershipIds } from "../../../_lib/manager-scope";

export async function GET(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const day =
    request.nextUrl.searchParams.get("day") || new Date().toISOString().slice(0, 10);
  const dayStart = `${day}T00:00:00.000Z`;
  const dayEnd = `${day}T23:59:59.999Z`;

  let membershipIds: string[] | null = null;
  if (auth.role === "manager") {
    membershipIds = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
  }

  let membersQuery = auth.service
    .from("organization_memberships")
    .select("id, role, department, profiles ( full_name, email ), member_live_status ( status, last_pulse_at )")
    .eq("organization_id", auth.organizationId)
    .eq("is_active", true);
  if (membershipIds) membersQuery = membersQuery.in("id", membershipIds);

  const { data: members, error: memErr } = await membersQuery;
  if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 });

  let sessionsQuery = auth.service
    .from("attendance_sessions")
    .select("id, membership_id, started_at, ended_at, state")
    .eq("organization_id", auth.organizationId)
    .gte("started_at", dayStart)
    .lte("started_at", dayEnd);
  if (membershipIds) sessionsQuery = sessionsQuery.in("membership_id", membershipIds);
  const { data: sessions } = await sessionsQuery;

  const sessionByMember = new Map<string, typeof sessions>();
  for (const s of sessions || []) {
    const list = sessionByMember.get(s.membership_id) || [];
    list.push(s);
    sessionByMember.set(s.membership_id, list);
  }

  const { data: assignments } = await auth.service
    .from("shift_assignments")
    .select("membership_id, shift_templates ( start_time, end_time, goal_seconds, name )")
    .eq("organization_id", auth.organizationId)
    .lte("effective_from", day)
    .or(`effective_to.is.null,effective_to.gte.${day}`);

  const shiftByMember = new Map<string, any>();
  for (const a of assignments || []) {
    const tmpl = Array.isArray(a.shift_templates) ? a.shift_templates[0] : a.shift_templates;
    shiftByMember.set(a.membership_id, tmpl);
  }

  const rows = (members || []).map((m: any) => {
    const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    const live = Array.isArray(m.member_live_status)
      ? m.member_live_status[0]
      : m.member_live_status;
    const daySessions = sessionByMember.get(m.id) || [];
    const firstStart = daySessions
      .map((s) => s.started_at)
      .sort()[0] as string | undefined;
    const shift = shiftByMember.get(m.id);
    let late = false;
    if (firstStart && shift?.start_time) {
      const [h, min] = String(shift.start_time).split(":").map(Number);
      const scheduled = new Date(`${day}T00:00:00.000Z`);
      scheduled.setUTCHours(h, min, 0, 0);
      late = new Date(firstStart).getTime() > scheduled.getTime() + 5 * 60 * 1000;
    }
    const absent = daySessions.length === 0 && live?.status !== "on_leave";

    return {
      membershipId: m.id,
      fullName: profile?.full_name || "Unknown",
      email: profile?.email,
      department: m.department,
      liveStatus: live?.status || "offline",
      firstClockIn: firstStart || null,
      sessionCount: daySessions.length,
      shiftName: shift?.name || null,
      shiftStart: shift?.start_time || null,
      late,
      absent,
    };
  });

  return NextResponse.json({ day, rows });
}
