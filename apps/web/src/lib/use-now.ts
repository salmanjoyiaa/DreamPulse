"use client";
import { useSyncExternalStore } from "react";

/**
 * The current time, ticking every `interval` ms. Null during server rendering and hydration,
 * so markup matches; every client component shares one timer per interval.
 */
const clocks = new Map<number, { now: number; listeners: Set<() => void>; timer: ReturnType<typeof setInterval> | null }>();

function clock(interval: number) {
  let c = clocks.get(interval);
  if (!c) {
    c = { now: Date.now(), listeners: new Set(), timer: null };
    clocks.set(interval, c);
  }
  return c;
}

export function useNow(interval = 1000): number | null {
  return useSyncExternalStore(
    (onChange) => {
      const c = clock(interval);
      c.listeners.add(onChange);
      if (!c.timer) {
        c.now = Date.now();
        c.timer = setInterval(() => {
          c.now = Date.now();
          c.listeners.forEach((l) => l());
        }, interval);
      }
      return () => {
        c.listeners.delete(onChange);
        if (!c.listeners.size && c.timer) {
          clearInterval(c.timer);
          c.timer = null;
        }
      };
    },
    () => clock(interval).now,
    () => null,
  );
}
