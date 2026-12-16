import { describe, expect, it } from "vitest";
import { cadenceLabel, describePolicy, hm, lastOccurrence, money, nextOccurrence, payrollTasks, periodLabel, periodOf, suggestPeriod } from "./payroll";

describe("pay periods", () => {
  it("monthly covers the calendar month, including February and leap years", () => {
    expect(periodOf("monthly", "2026-02-14")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(periodOf("monthly", "2028-02-29")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(periodOf("monthly", "2026-12-31")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  });
  it("twice a month splits on the 15th", () => {
    expect(periodOf("semimonthly", "2026-04-15")).toEqual({ start: "2026-04-01", end: "2026-04-15" });
    expect(periodOf("semimonthly", "2026-04-16")).toEqual({ start: "2026-04-16", end: "2026-04-30" });
  });
  it("weeks run Monday to Sunday", () => {
    expect(periodOf("weekly", "2026-12-17")).toEqual({ start: "2026-12-14", end: "2026-12-20" });
    expect(periodOf("weekly", "2026-12-20")).toEqual({ start: "2026-12-14", end: "2026-12-20" });
  });
  it("fortnights are 14 days, start on a Monday and do not overlap", () => {
    const a = periodOf("biweekly", "2026-12-17");
    expect(new Date(`${a.start}T00:00:00Z`).getUTCDay()).toBe(1);
    expect((Date.parse(a.end) - Date.parse(a.start)) / 86_400_000).toBe(13);
    expect(periodOf("biweekly", a.end)).toEqual(a);
  });
  it("suggests the last complete period, then the one after the latest run", () => {
    expect(suggestPeriod("monthly", "2026-12-17", null)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(suggestPeriod("monthly", "2026-12-17", "2026-11-30")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(suggestPeriod("semimonthly", "2026-12-17", null)).toEqual({ start: "2026-12-01", end: "2026-12-15" });
  });
});

describe("labels", () => {
  it("names months, single days and ranges", () => {
    expect(periodLabel("2026-11-01", "2026-11-30")).toBe("November 2026");
    expect(periodLabel("2026-12-16", "2026-12-16")).toBe("16 Dec 2026");
    expect(periodLabel("2026-12-14", "2026-12-20")).toBe("14 Dec – 20 Dec 2026");
    expect(periodLabel("2026-12-28", "2027-01-10")).toBe("28 Dec 2026 – 10 Jan 2027");
  });
  it("formats money and hours", () => {
    expect(money(1234.5, "USD")).toBe("$1,234.50");
    expect(money("75", "EUR")).toBe("€75.00");
    expect(hm(125)).toBe("2h 05m");
  });
});

describe("policies in words", () => {
  const base = { kind: "late" as const, charge: "fixed" as const, amount: 500, grace_minutes: 0, free_times: 0, every_times: 1, max_amount: null };
  it("says what is charged, when and up to how much", () => {
    expect(describePolicy(base, "USD")).toBe("$500.00 for each late arrival.");
    expect(describePolicy({ ...base, charge: "day_percent", amount: 50, every_times: 3 }, "USD")).toBe("50% of a day’s pay for every 3 late arrivals.");
    expect(describePolicy({ ...base, charge: "per_minute", amount: 2, grace_minutes: 15, free_times: 2, max_amount: 100 }, "USD")).toBe("$2.00 for every minute late, over 15 minutes, after the first 2 times in a pay run, up to $100.00 a pay run.");
    expect(describePolicy({ ...base, kind: "short_hours", charge: "lost_time" }, "USD")).toBe("The missing time at the person’s own rate.");
  });
});

describe("reminders", () => {
  const fri = { cadence: "weekly" as const, weekday: 5, month_day: null };
  const end = { cadence: "monthly" as const, weekday: null, month_day: 31 };
  it("finds the last and next day, also in short months", () => {
    expect(lastOccurrence(fri, "2026-12-17")).toBe("2026-12-11");
    expect(lastOccurrence(fri, "2026-12-18")).toBe("2026-12-18");
    expect(nextOccurrence(fri, "2026-12-18")).toBe("2026-12-25");
    expect(lastOccurrence(end, "2027-02-28")).toBe("2027-02-28");
    expect(lastOccurrence(end, "2027-03-30")).toBe("2027-02-28");
    expect(nextOccurrence(end, "2027-01-31")).toBe("2027-02-28");
    expect(nextOccurrence({ ...end, month_day: 1 }, "2026-12-01")).toBe("2027-01-01");
  });
  it("names the rhythm", () => {
    expect([cadenceLabel(fri), cadenceLabel(end), cadenceLabel({ ...end, month_day: 22 }), cadenceLabel({ ...end, month_day: 11 })]).toEqual(["Every Friday", "Last day of every month", "22nd of every month", "11th of every month"]);
  });
  const base = { today: "2026-12-17", frequency: "monthly" as const, remindAdmin: true, daysBefore: 2, firstRateFrom: "2026-01-01", runs: [], reminders: [] };
  const run = { id: "r1", period_start: "2026-11-01", period_end: "2026-11-30", total_net: 100, currency: "USD" };
  it("asks for the pay run that is due, then approval, then payment, then nothing", () => {
    expect(payrollTasks(base).map((t) => [t.title, t.state])).toEqual([["Run payroll for November 2026", "overdue"]]);
    expect(payrollTasks({ ...base, runs: [{ ...run, status: "draft" }] }).map((t) => t.title)).toEqual(["Approve payroll for November 2026"]);
    expect(payrollTasks({ ...base, runs: [{ ...run, status: "approved" }] }).map((t) => t.title)).toEqual(["Pay November 2026"]);
    expect(payrollTasks({ ...base, runs: [{ ...run, status: "paid" }] })).toEqual([]);
  });
  it("warns the chosen number of days ahead and can be switched off", () => {
    const paid = { ...base, runs: [{ ...run, status: "paid" }] };
    expect(payrollTasks({ ...paid, today: "2026-12-30" }).map((t) => [t.title, t.state])).toEqual([["Run payroll for December 2026", "soon"]]);
    expect(payrollTasks({ ...paid, today: "2026-12-29" })).toEqual([]);
    expect(payrollTasks({ ...base, remindAdmin: false })).toEqual([]);
  });
  it("does not ask a new company for months before anyone had a pay rate", () => {
    expect(payrollTasks({ ...base, firstRateFrom: "2026-12-10" })).toEqual([]);
    expect(payrollTasks({ ...base, firstRateFrom: null })).toEqual([]);
  });
  it("keeps a missed reminder until it is done, then waits for the next one", () => {
    const r = { id: "a", title: "Check overtime", ...fri, active: true, done_through: null, created_on: "2026-12-01" };
    const only = { ...base, remindAdmin: false };
    expect(payrollTasks({ ...only, reminders: [r] })).toMatchObject([{ due: "2026-12-11", state: "overdue", reminder: { id: "a", date: "2026-12-11" } }]);
    expect(payrollTasks({ ...only, reminders: [{ ...r, done_through: "2026-12-11" }] })).toMatchObject([{ due: "2026-12-18", state: "soon" }]);
    expect(payrollTasks({ ...only, reminders: [{ ...r, done_through: "2026-12-18" }] })).toEqual([]);
    expect(payrollTasks({ ...only, reminders: [{ ...r, active: false }] })).toEqual([]);
    expect(payrollTasks({ ...only, today: "2026-12-14", reminders: [{ ...r, created_on: "2026-12-14" }] })).toEqual([]);
  });
});
