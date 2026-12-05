import { NextRequest, NextResponse } from "next/server";
import { applyAttendanceAction, state } from "../../../_lib/state";

type AttendanceAction = "pause" | "resume" | "clock_out";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { action?: AttendanceAction; project?: string };
  if (!body.action) {
    return NextResponse.json({ error: "missing_action" }, { status: 400 });
  }
  applyAttendanceAction(body.action, body.project);
  return NextResponse.json({
    status: state.attendanceState,
    project: state.currentProject,
    startedAt: state.startedAtIso,
  });
}
