import { defaultApprovals, pulseRows, type ApprovalItem, type PulseRow } from "./mock";

type AttendanceState = "working" | "manual_break" | "clocked_out";

class InMemoryState {
  approvals: ApprovalItem[] = [...defaultApprovals];
  pulses: PulseRow[] = [...pulseRows];
  attendanceState: AttendanceState = "working";
  currentProject = "Guest messaging";
  startedAtIso = new Date(Date.now() - 4 * 60 * 60 * 1000 - 32 * 60 * 1000).toISOString();
}

declare global {
  var __dreampulseState: InMemoryState | undefined;
}

export const state = globalThis.__dreampulseState ?? new InMemoryState();
if (!globalThis.__dreampulseState) globalThis.__dreampulseState = state;

export function applyAttendanceAction(action: "pause" | "resume" | "clock_out", project?: string) {
  if (action === "pause") {
    state.attendanceState = "manual_break";
  } else if (action === "resume") {
    state.attendanceState = "working";
    if (project) state.currentProject = project;
  } else {
    state.attendanceState = "clocked_out";
  }
}

export function updateApproval(id: string, status: "approved" | "rejected") {
  state.approvals = state.approvals.map((approval) =>
    approval.id === id ? { ...approval, status } : approval
  );
}
