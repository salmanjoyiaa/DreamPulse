import { POLICY_DEFAULTS } from "@dreampulse/config";

/**
 * Idle detection state machine used by the desktop tracker.
 * Input: seconds since last user input. Output: what the tracker should show or do.
 *
 *   active  ── idle ≥ warning ──▶ warning ── idle ≥ autoBreak ──▶ auto_break
 *     ▲                              │                                │
 *     └──────── input ───────────────┘◀──── input (autoResume) ───────┘
 */
export type IdleState = "active" | "warning" | "auto_break";

export type IdlePolicy = {
  warningSeconds: number;
  autoBreakSeconds: number;
  autoResume: boolean;
};

export const DEFAULT_IDLE_POLICY: IdlePolicy = {
  warningSeconds: POLICY_DEFAULTS.idleWarningSeconds,
  autoBreakSeconds: POLICY_DEFAULTS.autoBreakSeconds,
  autoResume: true,
};

export type IdleTransition =
  | { type: "none" }
  | { type: "warn"; secondsLeft: number }
  | { type: "start_auto_break"; idleSinceSecondsAgo: number }
  | { type: "resume" };

export function nextIdleState(
  current: IdleState,
  idleSeconds: number,
  policy: IdlePolicy = DEFAULT_IDLE_POLICY,
): { state: IdleState; transition: IdleTransition } {
  if (current === "auto_break") {
    if (idleSeconds < 2 && policy.autoResume) return { state: "active", transition: { type: "resume" } };
    return { state: "auto_break", transition: { type: "none" } };
  }
  if (idleSeconds >= policy.autoBreakSeconds) {
    return { state: "auto_break", transition: { type: "start_auto_break", idleSinceSecondsAgo: idleSeconds } };
  }
  if (idleSeconds >= policy.warningSeconds) {
    return {
      state: "warning",
      transition: { type: "warn", secondsLeft: policy.autoBreakSeconds - idleSeconds },
    };
  }
  return { state: "active", transition: { type: "none" } };
}

/** Fraction (0..1) of the idle bar shown in the "Automatic break · Armed" card. */
export function idleProgress(idleSeconds: number, policy: IdlePolicy = DEFAULT_IDLE_POLICY): number {
  return Math.min(1, Math.max(0, idleSeconds / policy.autoBreakSeconds));
}
