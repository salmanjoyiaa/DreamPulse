import type { Segment } from "@dreampulse/core";
import { Pulse } from "@dreampulse/ui";

/** Roster-sized pulse: beats while working, flat on breaks, dotted when idle. */
export function MiniPulse({ segments, windowStart, windowEnd, now, width = 220 }: { segments: Segment[]; windowStart: number; windowEnd: number; now: number; width?: number }) {
  return (
    <div style={{ width }} className="max-w-full">
      <Pulse segments={segments} windowStart={windowStart} windowEnd={windowEnd} now={now} height={28} width={width} density={14} animated={false} label="Today’s activity" />
    </div>
  );
}
