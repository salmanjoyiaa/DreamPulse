/**
 * Timeline segments for <Pulse /> and the "Today's timeline" bar.
 * Entries are clipped to the window and gaps become "future" (after now) or "gap" (before now).
 */
export type SegmentKind = "work" | "break" | "auto_break" | "idle" | "gap" | "future";

export type Entry = { kind: "work" | "break" | "auto_break" | "idle"; start: number; end: number | null };
export type Segment = { kind: SegmentKind; start: number; end: number };

export function buildSegments(entries: Entry[], windowStart: number, windowEnd: number, now: number): Segment[] {
  const clipped = entries
    .map((e) => ({ kind: e.kind, start: Math.max(e.start, windowStart), end: Math.min(e.end ?? now, windowEnd) }))
    .filter((e) => e.end > e.start)
    .sort((a, b) => a.start - b.start);

  const out: Segment[] = [];
  let cursor = windowStart;
  const pushGap = (from: number, to: number) => {
    if (to <= from) return;
    const split = Math.min(Math.max(now, from), to);
    if (split > from) out.push({ kind: "gap", start: from, end: split });
    if (to > split) out.push({ kind: "future", start: split, end: to });
  };

  for (const e of clipped) {
    const start = Math.max(e.start, cursor);
    if (start >= e.end) continue;
    pushGap(cursor, start);
    const last = out[out.length - 1];
    if (last && last.kind === e.kind && last.end === start) last.end = e.end;
    else out.push({ kind: e.kind, start, end: e.end });
    cursor = e.end;
  }
  pushGap(cursor, windowEnd);
  return out;
}

export function totalsByKind(entries: Entry[], now: number): Record<Entry["kind"], number> {
  const totals = { work: 0, break: 0, auto_break: 0, idle: 0 };
  for (const e of entries) {
    const end = e.end ?? now;
    if (end > e.start) totals[e.kind] += (end - e.start) / 1000;
  }
  return totals;
}
