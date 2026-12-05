/** Shared attendance / project time math (server + desktop). */

export type Interval = { startMs: number; endMs: number | null };

export function closedDurationMs(intervals: Interval[], nowMs = Date.now()): number {
  let total = 0;
  for (const i of intervals) {
    const end = i.endMs ?? nowMs;
    if (end > i.startMs) total += end - i.startMs;
  }
  return total;
}

/** Active working = logged project + unlogged working (excludes breaks). */
export function activeWorkingMs(loggedMs: number, unloggedMs: number): number {
  return Math.max(0, loggedMs) + Math.max(0, unloggedMs);
}

/** Attendance span may include breaks separately from active working. */
export function attendanceDurationMs(workingMs: number, breakMs: number): number {
  return Math.max(0, workingMs) + Math.max(0, breakMs);
}

export function formatDuration(totalSeconds: number): string {
  const elapsed = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export const IDLE_WARN_SECONDS = 4 * 60;
export const IDLE_AUTO_BREAK_SECONDS = 5 * 60;
export const SCREENSHOT_INTERVAL_MS = 5 * 60 * 1000;
