import { addDays } from "@dreampulse/core";

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";

export const FREQUENCY_LABEL: Record<PayFrequency, string> = {
  weekly: "Weekly",
  biweekly: "Every two weeks",
  semimonthly: "Twice a month (1–15, 16–end)",
  monthly: "Monthly",
};

export const CURRENCY_NAME: Record<string, string> = {
  USD: "US dollar",
  PKR: "Pakistani rupee",
  EUR: "Euro",
  GBP: "British pound",
  INR: "Indian rupee",
  AED: "UAE dirham",
  SAR: "Saudi riyal",
  QAR: "Qatari riyal",
  KWD: "Kuwaiti dinar",
  OMR: "Omani rial",
  BHD: "Bahraini dinar",
  CAD: "Canadian dollar",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CHF: "Swiss franc",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
  DKK: "Danish krone",
  PLN: "Polish złoty",
  TRY: "Turkish lira",
  EGP: "Egyptian pound",
  BDT: "Bangladeshi taka",
  LKR: "Sri Lankan rupee",
  NPR: "Nepalese rupee",
  PHP: "Philippine peso",
  IDR: "Indonesian rupiah",
  MYR: "Malaysian ringgit",
  SGD: "Singapore dollar",
  HKD: "Hong Kong dollar",
  CNY: "Chinese yuan",
  JPY: "Japanese yen",
  ZAR: "South African rand",
  NGN: "Nigerian naira",
  KES: "Kenyan shilling",
  BRL: "Brazilian real",
  MXN: "Mexican peso",
};
/** Options for a currency picker; a currency saved earlier that is not in the list stays selectable. */
export const currencyOptions = (current?: string) =>
  [...(current && !CURRENCY_NAME[current] ? [current] : []), ...Object.keys(CURRENCY_NAME)].map((c) => ({ value: c, label: CURRENCY_NAME[c] ? `${c} · ${CURRENCY_NAME[c]}` : c }));

export type PayType = "hourly" | "weekly" | "monthly";
export const PAY_TYPE: Record<PayType, { label: string; per: string; short: string; help: string }> = {
  hourly: { label: "Hourly", per: "hour", short: "h", help: "Paid for tracked hours, with overtime and paid leave." },
  weekly: { label: "Weekly salary", per: "week", short: "wk", help: "A fixed amount for each week. Unpaid leave is taken off per working day." },
  monthly: { label: "Monthly salary", per: "month", short: "mo", help: "A fixed monthly amount. Unpaid leave is taken off per working day." },
};
export const payType = (t: string) => PAY_TYPE[t as PayType] ?? PAY_TYPE.hourly;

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

// ------------------------------------------------------------------ pay policies
export type PolicyKind = "late" | "absence" | "short_hours";
export type PolicyCharge = "fixed" | "per_minute" | "day_percent" | "lost_time";
export type PayPolicy = {
  id: string;
  name: string;
  kind: PolicyKind;
  charge: PolicyCharge;
  amount: number;
  grace_minutes: number;
  free_times: number;
  every_times: number;
  max_amount: number | null;
  active: boolean;
};

export const POLICY_KIND: Record<PolicyKind, { label: string; unit: [string, string]; help: string }> = {
  late: { label: "Late clock-in", unit: ["late arrival", "late arrivals"], help: "Clocking in after the start of the person’s timetable." },
  absence: { label: "Absence", unit: ["missed day", "missed days"], help: "A scheduled day without clocking in and without approved leave." },
  short_hours: { label: "Short hours", unit: ["short day", "short days"], help: "Working fewer hours than the timetable asks for that day." },
};
export const POLICY_CHARGE: Record<PolicyCharge, string> = {
  fixed: "A fixed amount",
  per_minute: "An amount per minute",
  day_percent: "A share of a day’s pay",
  lost_time: "The unpaid time itself",
};
export const chargesFor = (kind: PolicyKind): PolicyCharge[] => (kind === "absence" ? ["day_percent", "fixed"] : ["fixed", "per_minute", "day_percent", "lost_time"]);
/** Hourly staff are already not paid for time they miss, so these rules only touch salaries. */
export const salariedOnly = (p: Pick<PayPolicy, "kind" | "charge">) => p.charge === "lost_time" || (p.charge === "day_percent" && p.kind !== "late");

const num = (n: number) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** One plain sentence, shown to admins and to the employees it applies to. */
export function describePolicy(p: Omit<PayPolicy, "id" | "name" | "active">, currency: string): string {
  const [one, many] = POLICY_KIND[p.kind].unit;
  const each = p.every_times > 1 ? `every ${p.every_times} ${many}` : `each ${one}`;
  const what =
    p.charge === "fixed" ? `${money(p.amount, currency)} for ${each}`
    : p.charge === "day_percent" ? `${num(p.amount)}% of a day’s pay for ${each}`
    : p.charge === "per_minute" ? `${money(p.amount, currency)} for every minute ${p.kind === "late" ? "late" : "missing"}`
    : `The ${p.kind === "late" ? "minutes late" : "missing time"} at the person’s own rate`;
  const limits = [
    p.grace_minutes > 0 ? `over ${p.grace_minutes} minutes` : "",
    p.free_times > 0 ? `after the first ${p.free_times === 1 ? "time" : `${p.free_times} times`} in a pay run` : "",
    p.max_amount ? `up to ${money(p.max_amount, currency)} a pay run` : "",
  ].filter(Boolean);
  return `${what}${limits.length ? `, ${limits.join(", ")}` : ""}.`;
}

export type FineDetail = { policy: string; name: string; kind: PolicyKind; times: number; minutes: number; amount: number };
export const fineDetails = (v: unknown): FineDetail[] => (Array.isArray(v) ? (v as FineDetail[]) : []);
export function fineReason(f: FineDetail): string {
  const [one, many] = (POLICY_KIND[f.kind] ?? POLICY_KIND.late).unit;
  return `${f.times} ${f.times === 1 ? one : many}${f.minutes > 0 ? ` · ${hm(f.minutes)}` : ""}`;
}

// ------------------------------------------------------------------ reminders
export type ReminderRow = { id: string; title: string; cadence: "weekly" | "monthly"; weekday: number | null; month_day: number | null; active: boolean; done_through: string | null; created_on: string };
export type PayrollTask = { key: string; title: string; detail: string; due: string; state: "overdue" | "today" | "soon"; href: string; reminder?: { id: string; date: string } };

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const cadenceLabel = (r: Pick<ReminderRow, "cadence" | "weekday" | "month_day">) =>
  r.cadence === "weekly" ? `Every ${WEEKDAYS[(r.weekday ?? 1) - 1]}` : r.month_day === 31 ? "Last day of every month" : `${ordinal(r.month_day ?? 1)} of every month`;

/** The reminder's day on or before a date. Days 29 to 31 fall on the last day of shorter months. */
export function lastOccurrence(r: Pick<ReminderRow, "cadence" | "weekday" | "month_day">, ymd: string): string {
  if (r.cadence === "weekly") return addDays(ymd, -((isoDow(ymd) - (r.weekday ?? 1) + 7) % 7));
  const inMonth = (d: string) => {
    const last = lastOfMonth(d);
    return (r.month_day ?? 1) >= Number(last.slice(8)) ? last : `${d.slice(0, 8)}${String(r.month_day ?? 1).padStart(2, "0")}`;
  };
  const here = inMonth(ymd);
  return here <= ymd ? here : inMonth(addDays(`${ymd.slice(0, 8)}01`, -1));
}
export function nextOccurrence(r: Pick<ReminderRow, "cadence" | "weekday" | "month_day">, after: string): string {
  const reach = r.cadence === "weekly" ? 7 : 31;
  for (let i = 1; i <= reach; i++) {
    const d = addDays(after, i);
    if (lastOccurrence(r, d) === d) return d;
  }
  return addDays(after, reach);
}

const shortDate = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${d}T00:00:00Z`));
const stateOf = (due: string, today: string): PayrollTask["state"] => (due < today ? "overdue" : due === today ? "today" : "soon");
const dueText = (due: string, today: string) => (due === today ? "Due today" : due < today ? `Was due ${shortDate(due)}` : `Due ${shortDate(due)}`);

/** Everything the admin should do about payroll today: pay runs that are due and their own reminders. */
export function payrollTasks(o: {
  today: string;
  frequency: PayFrequency;
  remindAdmin: boolean;
  daysBefore: number;
  firstRateFrom: string | null;
  runs: { id: string; period_start: string; period_end: string; status: string; total_net: number; currency: string }[];
  reminders: ReminderRow[];
}): PayrollTask[] {
  const { today } = o;
  const tasks: PayrollTask[] = [];
  const horizon = addDays(today, o.daysBefore);
  if (o.remindAdmin && o.firstRateFrom) {
    for (const r of o.runs) {
      if (r.status === "paid" || r.period_end >= today) continue;
      const due = addDays(r.period_end, 1);
      const label = periodLabel(r.period_start, r.period_end);
      tasks.push(
        r.status === "draft"
          ? { key: `approve:${r.id}`, title: `Approve payroll for ${label}`, detail: `Draft of ${money(r.total_net, r.currency)} is waiting`, due, state: stateOf(due, today), href: `/app/payroll/${r.id}` }
          : { key: `pay:${r.id}`, title: `Pay ${label}`, detail: `${money(r.total_net, r.currency)} approved, not marked as paid`, due, state: stateOf(due, today), href: `/app/payroll/${r.id}` },
      );
    }
    const lastEnd = o.runs.reduce<string | null>((m, r) => (m === null || r.period_end > m ? r.period_end : m), null);
    let next = lastEnd ? periodOf(o.frequency, addDays(lastEnd, 1)) : suggestPeriod(o.frequency, today, null);
    // Nobody had a pay rate in that period: the first one to pay is the current period.
    if (next.end < o.firstRateFrom) next = periodOf(o.frequency, o.firstRateFrom);
    const due = addDays(next.end, 1);
    if (due <= horizon) tasks.push({ key: `run:${next.start}`, title: `Run payroll for ${periodLabel(next.start, next.end)}`, detail: dueText(due, today), due, state: stateOf(due, today), href: "/app/payroll" });
  }
  for (const r of o.reminders) {
    if (!r.active) continue;
    const last = lastOccurrence(r, today);
    const pending = last >= r.created_on && (r.done_through === null || last > r.done_through);
    const due = pending ? last : nextOccurrence(r, today);
    if (!pending && (due > horizon || (r.done_through !== null && due <= r.done_through))) continue;
    tasks.push({ key: `reminder:${r.id}`, title: r.title, detail: `${dueText(due, today)} · ${cadenceLabel(r).toLowerCase()}`, due, state: stateOf(due, today), href: "/app/payroll?tab=reminders", reminder: { id: r.id, date: due } });
  }
  return tasks.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}
