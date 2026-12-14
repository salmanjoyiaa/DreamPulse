/**
 * Timezone helpers built on Intl (no dependencies). All "local" values are in the company timezone.
 */
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export type LocalParts = { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number };
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function localParts(at: Date | number, tz: string): LocalParts {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(tz).formatToParts(new Date(at))) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour),
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WD[out.weekday ?? "Sun"] ?? 0,
  };
}

/** Minutes the zone is ahead of UTC at a given instant. */
export function tzOffsetMinutes(at: Date | number, tz: string): number {
  const p = localParts(at, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(new Date(at).getTime() / 1000) * 1000) / 60000);
}

/** "YYYY-MM-DD" of an instant in the zone. */
export function localDate(at: Date | number, tz: string): string {
  const p = localParts(at, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** The instant at which the zone's wall clock reads `ymd` + `minutes` after midnight. */
export function zonedTime(ymd: string, minutes: number, tz: string): Date {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d, 0, 0) + minutes * 60_000;
  let t = guess - tzOffsetMinutes(guess, tz) * 60_000;
  t = guess - tzOffsetMinutes(t, tz) * 60_000; // settle around DST changes
  return new Date(t);
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function weekdayOf(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday of the week containing `ymd`. */
export function startOfWeek(ymd: string): string {
  const wd = weekdayOf(ymd);
  return addDays(ymd, wd === 0 ? -6 : 1 - wd);
}

/** UTC bounds [start, end) of a local day. */
export function dayBounds(ymd: string, tz: string): { start: Date; end: Date } {
  return { start: zonedTime(ymd, 0, tz), end: zonedTime(addDays(ymd, 1), 0, tz) };
}

export function formatInTz(at: Date | number | string, tz: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts }).format(new Date(at));
}

/** "14:12" */
export function hhmm(at: Date | number | string, tz: string): string {
  return formatInTz(at, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}
