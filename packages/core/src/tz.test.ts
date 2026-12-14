import { describe, expect, it } from "vitest";
import { addDays, dayBounds, localDate, startOfWeek, tzOffsetMinutes, weekdayOf, zonedTime, hhmm } from "./tz";

describe("tz", () => {
  it("converts wall-clock time to instants", () => {
    expect(zonedTime("2026-12-05", 9 * 60, "Europe/Berlin").toISOString()).toBe("2026-12-05T08:00:00.000Z");
    expect(zonedTime("2026-07-05", 9 * 60, "Europe/Berlin").toISOString()).toBe("2026-07-05T07:00:00.000Z");
    expect(zonedTime("2026-12-05", 9 * 60, "Asia/Karachi").toISOString()).toBe("2026-12-05T04:00:00.000Z");
    expect(zonedTime("2026-12-05", 0, "America/New_York").toISOString()).toBe("2026-12-05T05:00:00.000Z");
  });
  it("handles the DST change day", () => {
    expect(zonedTime("2026-03-29", 12 * 60, "Europe/Berlin").toISOString()).toBe("2026-03-29T10:00:00.000Z");
    const { start, end } = dayBounds("2026-03-29", "Europe/Berlin");
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
  });
  it("reads local dates and offsets", () => {
    expect(localDate(new Date("2026-12-05T23:30:00Z"), "Europe/Berlin")).toBe("2026-12-06");
    expect(tzOffsetMinutes(new Date("2026-12-05T12:00:00Z"), "Asia/Kolkata")).toBe(330);
    expect(hhmm("2026-12-05T13:12:00Z", "Europe/Berlin")).toBe("14:12");
  });
  it("does calendar arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekdayOf("2026-12-14")).toBe(1);
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-14")).toBe("2026-12-14");
  });
});
