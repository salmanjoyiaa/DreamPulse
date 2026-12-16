import { addDays, startOfWeek } from "@dreampulse/core";

export type ReportRange = { key: string; from: string; to: string; label: string };

/** The date range behind a "This week / Last week / This month / Last month" tab. Dates are inclusive. */
export function reportRange(key: string | undefined, today: string): ReportRange {
  const week = startOfWeek(today);
  const month = `${today.slice(0, 7)}-01`;
  const [y, m] = today.split("-").map(Number) as [number, number];
  switch (key) {
    case "today":
      return { key, from: today, to: today, label: "Today" };
    case "last-week":
      return { key, from: addDays(week, -7), to: addDays(week, -1), label: "Last week" };
    case "month":
      return { key, from: month, to: today, label: "This month" };
    case "last-month":
      return { key, from: new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10), to: addDays(month, -1), label: "Last month" };
    default:
      return { key: "week", from: week, to: today, label: "This week" };
  }
}
