/** Daily goal and pace, as shown in the shift goal ring. Durations in seconds. */

/** Shift length minus break allowance gives the daily goal (8h30 − 1h = 7h30). */
export function dailyGoalSeconds(shiftStartMin: number, shiftEndMin: number, breakMinutes: number): number {
  let length = shiftEndMin - shiftStartMin;
  if (length <= 0) length += 24 * 60;
  return Math.max(0, (length - breakMinutes) * 60);
}

export type Pace = { percent: number; leftSeconds: number; finishAt: Date | null };

export function pace(workedSeconds: number, goalSeconds: number, now: Date, working: boolean): Pace {
  const left = Math.max(0, goalSeconds - workedSeconds);
  return {
    percent: goalSeconds > 0 ? Math.min(100, Math.round((workedSeconds / goalSeconds) * 100)) : 0,
    leftSeconds: left,
    finishAt: working ? new Date(now.getTime() + left * 1000) : null,
  };
}

/** Minutes after midnight for "09:30". */
export function parseHHMM(value: string): number {
  const [h, m] = value.split(":").map((x) => Number.parseInt(x, 10));
  return (h ?? 0) * 60 + (m ?? 0);
}
