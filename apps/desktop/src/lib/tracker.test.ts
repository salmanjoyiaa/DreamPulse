import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {}, errorCode: () => null }));
vi.mock("./native", () => ({ APP_VERSION: "test", isTauri: false, activeWindow: vi.fn(), captureScreen: vi.fn(), deviceInfo: vi.fn(), idleSeconds: vi.fn(), setTrayStatus: vi.fn() }));
vi.mock("./store", () => ({ store: {} }));

const { currentProject, projectRunSeconds, statusOf, totals } = await import("./tracker");
type E = Parameters<typeof statusOf>[0][number];

const H = 3_600_000;
const t0 = Date.UTC(2026, 11, 15, 9);
const day: E[] = [
  { kind: "work", project_id: "a", start: t0, end: t0 + 2 * H },
  { kind: "break", project_id: null, start: t0 + 2 * H, end: t0 + 2.5 * H },
  { kind: "work", project_id: null, start: t0 + 2.5 * H, end: t0 + 3 * H },
  { kind: "work", project_id: "b", start: t0 + 3 * H, end: null },
];

describe("tracker derived state", () => {
  it("reads status from the open entry", () => {
    expect(statusOf([])).toBe("clocked_out");
    expect(statusOf(day)).toBe("working");
    expect(statusOf([...day.slice(0, 1), { kind: "auto_break", project_id: null, start: t0 + 2 * H, end: null }])).toBe("auto_break");
    expect(statusOf([{ kind: "idle", project_id: null, start: t0, end: null }])).toBe("paused");
    expect(statusOf(day.slice(0, 3))).toBe("clocked_out");
  });

  it("totals work, breaks, logged and unlogged time", () => {
    const now = t0 + 4 * H;
    const t = totals(day, now);
    expect(t.work).toBe(3.5 * 3600);
    expect(t.breaks).toBe(0.5 * 3600);
    expect(t.logged).toBe(3 * 3600);
    expect(t.unlogged).toBe(0.5 * 3600);
    expect(t.byProject.get("a")).toBe(2 * 3600);
    expect(t.clockedInAt).toBe(t0);
  });

  it("resumes the last project after a break", () => {
    expect(currentProject(day)).toBe("b");
    expect(currentProject([day[0]!, { kind: "break", project_id: null, start: t0 + 2 * H, end: null }])).toBe("a");
  });

  it("sums a project's time across segments", () => {
    const segs: E[] = [day[0]!, { kind: "work", project_id: "a", start: t0 + 3 * H, end: t0 + 3.5 * H }];
    expect(projectRunSeconds(segs, "a", t0 + 5 * H)).toBe(2.5 * 3600);
    expect(projectRunSeconds(segs, null, t0)).toBe(0);
  });
});
