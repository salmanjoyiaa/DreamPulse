"use client";

import { useEffect, useState } from "react";
import { AreaChart } from "./area-chart";

type PulseApi = {
  pulseSeries?: number[];
  pulseSeriesMode?: "demo" | "supabase";
};

export function AttendanceCoverageChart({
  labels,
  solid,
  dashed,
  playheadAt,
}: {
  labels: string[];
  solid: number[];
  dashed: number[];
  playheadAt?: number;
}) {
  const [overlay, setOverlay] = useState<number[] | undefined>();
  const [overlayMode, setOverlayMode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/pulse");
        if (!res.ok) return;
        const data = (await res.json()) as PulseApi;
        if (cancelled || !data.pulseSeries?.length) return;
        if (data.pulseSeries.length === solid.length) {
          setOverlay(data.pulseSeries);
          setOverlayMode(data.pulseSeriesMode ?? "demo");
        }
      } catch {
        /* demo chart only */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [solid.length]);

  return (
    <div>
      {overlay ? (
        <p className="mb-1 text-[11px] text-[color:var(--muted)]">
          Live working pulses ({overlayMode})
        </p>
      ) : null}
      <AreaChart
        labels={labels}
        solid={solid}
        dashed={dashed}
        pulseOverlay={overlay}
        playheadAt={playheadAt}
      />
    </div>
  );
}