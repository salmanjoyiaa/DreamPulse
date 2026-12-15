import { afterEach, describe, expect, it, vi } from "vitest";
import { clockFor } from "./use-now";

afterEach(() => vi.useRealTimers());

describe("clockFor", () => {
  it("keeps the same subscribe and get between renders (a new one would re-render forever)", () => {
    const a = clockFor(1000);
    const b = clockFor(1000);
    expect(a.subscribe).toBe(b.subscribe);
    expect(a.get).toBe(b.get);
  });

  it("returns a stable value between ticks and stops with the last listener", () => {
    vi.useFakeTimers();
    const c = clockFor(777);
    const onChange = vi.fn();
    const off = c.subscribe(onChange);
    const first = c.get();
    vi.advanceTimersByTime(500);
    expect(c.get()).toBe(first);
    vi.advanceTimersByTime(300);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(c.get()).toBeGreaterThan(first);
    off();
    vi.advanceTimersByTime(5000);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
