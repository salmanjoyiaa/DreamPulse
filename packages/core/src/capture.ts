import type { SkipReason } from "@dreampulse/config";

/** Decides whether the tracker may capture now. Mirrors the product rules. */
export type CaptureContext = {
  screenshotsEnabled: boolean;
  status: "working" | "on_break" | "auto_break" | "paused" | "clocked_out";
  insideWorkWindow: boolean;
  workWindowOnly: boolean;
  privateWindow: boolean;
  skipPrivateWindows: boolean;
};

export type CaptureDecision = { capture: true } | { capture: false; skip: SkipReason | null };

export function decideCapture(c: CaptureContext): CaptureDecision {
  if (!c.screenshotsEnabled || c.status === "clocked_out") return { capture: false, skip: null };
  if (c.status === "paused") return { capture: false, skip: "paused" };
  if (c.status === "on_break" || c.status === "auto_break") return { capture: false, skip: "on_break" };
  if (c.workWindowOnly && !c.insideWorkWindow) return { capture: false, skip: "outside_work_window" };
  if (c.skipPrivateWindows && c.privateWindow) return { capture: false, skip: "private_window" };
  return { capture: true };
}

/** Window titles and apps that count as private. Matching is case-insensitive. */
export const PRIVATE_WINDOW_PATTERNS = [
  /incognito/i,
  /inprivate/i,
  /private browsing/i,
  /1password/i,
  /bitwarden/i,
  /keepass/i,
  /lastpass/i,
  /dashlane/i,
  /keychain access/i,
  /online banking/i,
  /\bbank\b/i,
];

export function isPrivateWindow(appName: string, title: string): boolean {
  const text = `${appName} ${title}`;
  return PRIVATE_WINDOW_PATTERNS.some((p) => p.test(text));
}

export function nextCaptureAt(lastCaptureMs: number | null, intervalMinutes: number, nowMs: number): number {
  const interval = intervalMinutes * 60_000;
  if (lastCaptureMs === null) return nowMs + interval;
  return Math.max(nowMs, lastCaptureMs + interval);
}

export function expiresAt(capturedAtMs: number, retentionDays: number): number {
  return capturedAtMs + retentionDays * 86_400_000;
}
