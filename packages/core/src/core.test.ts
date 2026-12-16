import { describe, expect, it } from "vitest";
import {
  ago,
  buildSegments,
  clock,
  dailyGoalSeconds,
  decideCapture,
  hm,
  idleProgress,
  initials,
  isPrivateWindow,
  nextIdleState,
  pace,
  parseHHMM,
  totalsByKind,
} from "./index";

describe("format", () => {
  it("formats clocks and durations like the designs", () => {
    expect(clock(4 * 3600 + 37 * 60 + 12)).toBe("04:37:12");
    expect(hm(4 * 3600 + 54 * 60)).toBe("4h 54m");
    expect(hm(48 * 60)).toBe("0h 48m");
    expect(hm(38 * 60, { short: true })).toBe("38m");
    expect(ago(0, 12_000)).toBe("12 s ago");
    expect(ago(0, 3 * 60_000)).toBe("3 min ago");
  });
  it("builds initials", () => {
    expect(initials("Daniel Reyes")).toBe("DR");
    expect(initials("Mei Lin Chen")).toBe("MC");
    expect(initials("Cher")).toBe("CH");
    expect(initials("  ")).toBe("?");
  });
});

describe("idle state machine", () => {
  it("warns at 4:00, breaks at 5:00 and resumes on input", () => {
    expect(nextIdleState("active", 30).state).toBe("active");
    const warn = nextIdleState("active", 240);
    expect(warn.state).toBe("warning");
    expect(warn.transition).toEqual({ type: "warn", secondsLeft: 60 });
    const brk = nextIdleState("warning", 300);
    expect(brk.state).toBe("auto_break");
    expect(brk.transition.type).toBe("start_auto_break");
    expect(nextIdleState("auto_break", 400).state).toBe("auto_break");
    expect(nextIdleState("auto_break", 0)).toEqual({ state: "active", transition: { type: "resume" } });
  });
  it("does not auto-resume when the policy says so", () => {
    const policy = { warningSeconds: 240, autoBreakSeconds: 300, autoResume: false };
    expect(nextIdleState("auto_break", 0, policy).state).toBe("auto_break");
  });
  it("reports idle bar progress", () => {
    expect(idleProgress(30)).toBeCloseTo(0.1);
    expect(idleProgress(900)).toBe(1);
  });
});

describe("timeline", () => {
  const h = (x: number) => x * 3_600_000;
  it("splits gaps into past gap and future around now", () => {
    const segs = buildSegments(
      [
        { kind: "work", start: h(9), end: h(11) },
        { kind: "break", start: h(11), end: h(11.5) },
        { kind: "work", start: h(11.5), end: null },
      ],
      h(9),
      h(17.5),
      h(14),
    );
    expect(segs.map((s) => s.kind)).toEqual(["work", "break", "work", "future"]);
    expect(segs.at(-1)).toEqual({ kind: "future", start: h(14), end: h(17.5) });
  });
  it("merges adjacent segments of the same kind and sums totals", () => {
    const entries = [
      { kind: "work" as const, start: h(9), end: h(10) },
      { kind: "work" as const, start: h(10), end: h(11) },
      { kind: "idle" as const, start: h(12), end: h(12.25) },
    ];
    const segs = buildSegments(entries, h(9), h(13), h(13));
    expect(segs).toEqual([
      { kind: "work", start: h(9), end: h(11) },
      { kind: "gap", start: h(11), end: h(12) },
      { kind: "idle", start: h(12), end: h(12.25) },
      { kind: "gap", start: h(12.25), end: h(13) },
    ]);
    expect(totalsByKind(entries, h(13))).toEqual({ work: 7200, break: 0, auto_break: 0, idle: 900 });
  });
});

describe("goal", () => {
  it("computes the daily goal from shift and break allowance", () => {
    expect(dailyGoalSeconds(parseHHMM("09:00"), parseHHMM("17:30"), 60)).toBe(7.5 * 3600);
    expect(dailyGoalSeconds(parseHHMM("22:00"), parseHHMM("06:00"), 30)).toBe(7.5 * 3600);
  });
  it("computes pace and finish time", () => {
    const now = new Date("2026-12-05T14:12:00Z");
    const p = pace(5 * 3600 + 42 * 60, 7.5 * 3600, now, true);
    expect(p.percent).toBe(76);
    expect(p.leftSeconds).toBe(6480);
    expect(p.finishAt?.toISOString()).toBe("2026-12-05T16:00:00.000Z");
  });
});

describe("capture rules", () => {
  const base = {
    screenshotsEnabled: true,
    status: "working" as const,
    insideWorkWindow: true,
    workWindowOnly: true,
    privateWindow: false,
    skipPrivateWindows: true,
  };
  it("captures only inside the work window while working", () => {
    expect(decideCapture(base)).toEqual({ capture: true });
    expect(decideCapture({ ...base, insideWorkWindow: false })).toEqual({ capture: false, skip: "outside_work_window" });
    expect(decideCapture({ ...base, status: "on_break" })).toEqual({ capture: true });
    expect(decideCapture({ ...base, status: "auto_break" })).toEqual({ capture: true });
    expect(decideCapture({ ...base, status: "paused" })).toEqual({ capture: true });
    expect(decideCapture({ ...base, status: "clocked_out" })).toEqual({ capture: false, skip: null });
    expect(decideCapture({ ...base, screenshotsEnabled: false })).toEqual({ capture: false, skip: null });
  });
  it("skips private windows", () => {
    expect(isPrivateWindow("Google Chrome", "New Incognito Tab")).toBe(true);
    expect(isPrivateWindow("1Password 8", "Vault")).toBe(true);
    expect(isPrivateWindow("Slack", "#guest-support")).toBe(false);
    expect(decideCapture({ ...base, privateWindow: true })).toEqual({ capture: false, skip: "private_window" });
  });
});

import { siteFromWindow } from "./sites";
describe("websites from window titles", () => {
  it("recognises the site, never the page", () => {
    expect(siteFromWindow("Google Chrome", "Pull requests · salmanjoyiaa/DreamPulse · GitHub - Google Chrome")).toBe("github.com");
    expect(siteFromWindow("Google Chrome", "Inbox (3) - someone@gmail.com - Gmail - Google Chrome")).toBe("mail.google.com");
    expect(siteFromWindow("Microsoft Edge", "How to cook rice - YouTube - Personal - Microsoft​ Edge")).toBe("youtube.com");
    expect(siteFromWindow("Firefox", "Quarterly plan - Google Sheets — Mozilla Firefox")).toBe("sheets.google.com");
    expect(siteFromWindow("Google Chrome", "dreampulse-ten.vercel.app/me - Google Chrome")).toBe("dreampulse-ten.vercel.app");
    expect(siteFromWindow("Google Chrome", "localhost:3000/app - Google Chrome")).toBe("localhost:3000");
  });
  it("records nothing it cannot place, or outside a browser", () => {
    expect(siteFromWindow("Google Chrome", "My private notes - Google Chrome")).toBeNull();
    expect(siteFromWindow("Google Chrome", "New Tab - Google Chrome")).toBeNull();
    expect(siteFromWindow("Visual Studio Code", "github.com - README.md")).toBeNull();
    expect(siteFromWindow("Google Chrome", "report.pdf - Google Chrome")).toBeNull();
  });
});
