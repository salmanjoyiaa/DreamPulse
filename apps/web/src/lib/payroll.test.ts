import { describe, expect, it } from "vitest";
import { hm, money, periodLabel, periodOf, suggestPeriod } from "./payroll";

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
