"use client";
import { useSyncExternalStore } from "react";

type Clock = { subscribe: (onChange: () => void) => () => void; get: () => number };
const clocks = new Map<number, Clock>();

/**
 * One shared timer per interval. `subscribe` and `get` must keep the same identity between renders:
 * React re-subscribes when they change, and a re-subscription that moves the time would render again,
 * without end.
 */
export function clockFor(interval: number): Clock {
  const existing = clocks.get(interval);
  if (existing) return existing;
  let now = Date.now();
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();
  const tick = () => {
    now = Date.now();
    listeners.forEach((l) => l());
  };
  const made: Clock = {
    subscribe(onChange) {
      listeners.add(onChange);
      if (!timer) {
        now = Date.now();
        timer = setInterval(tick, interval);
      }
      return () => {
        listeners.delete(onChange);
        if (!listeners.size && timer) {
          clearInterval(timer);
          timer = null;
        }
      };
    },
    get: () => now,
  };
  clocks.set(interval, made);
  return made;
}

const onServer = () => null;

/** The current time, ticking every `interval` ms. Null during server rendering and hydration, so markup matches. */
export function useNow(interval = 1000): number | null {
  const c = clockFor(interval);
  return useSyncExternalStore(c.subscribe, c.get, onServer);
}
