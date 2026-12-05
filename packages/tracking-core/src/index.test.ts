import { describe, expect, it } from "vitest";
import {
  activeWorkingMs,
  attendanceDurationMs,
  closedDurationMs,
  formatDuration,
} from "./index";

describe("tracking-core", () => {
  it("sums closed intervals", () => {
    expect(
      closedDurationMs([
        { startMs: 0, endMs: 1000 },
        { startMs: 2000, endMs: 2500 },
      ]),
    ).toBe(1500);
  });

  it("computes active working without breaks", () => {
    expect(activeWorkingMs(3600_000, 600_000)).toBe(4200_000);
  });

  it("attendance includes breaks separately", () => {
    expect(attendanceDurationMs(3600_000, 300_000)).toBe(3900_000);
  });

  it("formats duration", () => {
    expect(formatDuration(3661)).toBe("01:01:01");
  });
});
