import { addDays } from "@dreampulse/core";

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";

export const FREQUENCY_LABEL: Record<PayFrequency, string> = {
  weekly: "Weekly",
  biweekly: "Every two weeks",
  semimonthly: "Twice a month (1–15, 16–end)",
  monthly: "Monthly",
};

export const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "INR", "AED", "SAR", "CAD", "AUD", "PHP", "BDT", "NGN", "ZAR", "SGD", "MYR"] as const;

export function money(n: number | string | null | undefined, currency: string): string {
  const v = Number(n ?? 0);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(v);
  } catch {
    return `${currency} ${v.toFixed(2)}`;
  }
}

/** 125 minutes -> "2h 05m". */
export function hm(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

const lastOfMonth = (ymd: string) => {
  const [y, m] = ymd.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const isoDow = (ymd: string) => ((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** The pay period that contains a date. */
export function periodOf(freq: PayFrequency, ymd: string): { start: string; end: string } {
  const day = Number(ymd.slice(8, 10));
  const month = ymd.slice(0, 8);
  switch (freq) {
    case "monthly":
      return { start: `${month}01`, end: lastOfMonth(ymd) };
    case "semimonthly":
      return day <= 15 ? { start: `${month}01`, end: `${month}15` } : { start: `${month}16`, end: lastOfMonth(ymd) };
    case "weekly": {
      const start = addDays(ymd, 1 - isoDow(ymd));
      return { start, end: addDays(start, 6) };
    }
    case "biweekly": {
      // Fortnights counted from Monday 5 January 1970, which keeps every company on the same grid.
      const monday = addDays(ymd, 1 - isoDow(ymd));
      const weeks = Math.floor((Date.parse(`${monday}T00:00:00Z`) - Date.parse("1970-01-05T00:00:00Z")) / (7 * 86_400_000));
      const start = weeks % 2 === 0 ? monday : addDays(monday, -7);
      return { start, end: addDays(start, 13) };
    }
  }
}

/** The next period to pay: after the last run, or the last complete period before today. */
export function suggestPeriod(freq: PayFrequency, today: string, lastEnd: string | null): { start: string; end: string } {
  if (lastEnd) {
    const next = periodOf(freq, addDays(lastEnd, 1));
    if (next.start <= today) return next;
  }
  const current = periodOf(freq, today);
  return periodOf(freq, addDays(current.start, -1));
}

export function periodLabel(start: string, end: string): string {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${d}T00:00:00Z`));
  if (start === end) return f(start, { day: "numeric", month: "short", year: "numeric" });
  if (start.slice(0, 7) === end.slice(0, 7) && start.endsWith("-01") && end === lastOfMonth(start)) return f(start, { month: "long", year: "numeric" });
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${f(start, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

export const RUN_STATUS: Record<string, { label: string; tone: "neutral" | "warning" | "success" | "primary" }> = {
  draft: { label: "Draft", tone: "warning" },
  approved: { label: "Approved", tone: "primary" },
  paid: { label: "Paid", tone: "success" },
};
