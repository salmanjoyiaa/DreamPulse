import type { Segment } from "@dreampulse/core";
import * as React from "react";
import { cn } from "./cn";

/**
 * The Pulse: one SVG line for a working day.
 *   work        ECG beats (orange, softly glowing, animated unless prefers-reduced-motion)
 *   break       flat line (amber)
 *   idle/auto   dotted (violet-grey)
 *   gap         flat faint line (past time with nothing tracked)
 *   future      dotted faint line
 *   now         glowing dot
 * Optional hour axis and goal marker.
 */
export type PulseProps = {
  segments: Segment[];
  windowStart: number;
  windowEnd: number;
  now?: number;
  height?: number;
  width?: number;
  showAxis?: boolean;
  axisLabels?: { at: number; label: string }[];
  goalAt?: number | null;
  goalLabel?: string;
  animated?: boolean;
  className?: string;
  label?: string;
  density?: number; // pixels per beat
};

const COLORS = {
  work: "#FA6436",
  break: "#FAAC36",
  idle: "#8F7FB8",
  auto_break: "#A78BFA",
  gap: "#3a3330",
  future: "#4a423d",
};

function rand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/** Builds an ECG-like path between x0 and x1 around baseline y. */
export function beatPath(x0: number, x1: number, y: number, amp: number, density: number, seed = 1): string {
  let d = `M${x0.toFixed(1)},${y.toFixed(1)}`;
  let x = x0;
  let i = 0;
  while (x < x1) {
    const w = density * (0.8 + rand(seed + i) * 0.5);
    const a = amp * (0.55 + rand(seed + i * 7) * 0.45);
    const flat = w * 0.45;
    const pts: [number, number][] = [
      [x + flat, y],
      [x + flat + w * 0.06, y - a * 0.18],
      [x + flat + w * 0.12, y],
      [x + flat + w * 0.17, y + a * 0.22],
      [x + flat + w * 0.24, y - a],
      [x + flat + w * 0.31, y + a * 0.55],
      [x + flat + w * 0.38, y],
      [x + w, y],
    ];
    for (const [px, py] of pts) {
      if (px > x1) {
        d += ` L${x1.toFixed(1)},${y.toFixed(1)}`;
        return d;
      }
      d += ` L${px.toFixed(1)},${py.toFixed(1)}`;
    }
    x += w;
    i++;
  }
  return d;
}

export function Pulse({
  segments,
  windowStart,
  windowEnd,
  now,
  height = 64,
  width = 800,
  showAxis = false,
  axisLabels,
  goalAt,
  goalLabel = "Goal",
  animated = true,
  className,
  label,
  density = 34,
}: PulseProps) {
  const id = React.useId().replace(/:/g, "");
  const axisH = showAxis ? 22 : 0;
  const plotH = height - axisH;
  const y = plotH / 2;
  const amp = plotH * 0.4;
  const span = Math.max(1, windowEnd - windowStart);
  const toX = (t: number) => ((t - windowStart) / span) * width;
  const nowX = now !== undefined && now >= windowStart && now <= windowEnd ? toX(now) : null;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("block w-full overflow-visible", className)}
      style={{ height }}
      role="img"
      aria-label={label ?? "Activity pulse for the day"}
    >
      <defs>
        <filter id={`${id}-glow`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={`${id}-now`}>
          <stop offset="0%" stopColor="#FA6436" stopOpacity=".55" />
          <stop offset="100%" stopColor="#FA6436" stopOpacity="0" />
        </radialGradient>
      </defs>

      {segments.map((s, i) => {
        const x0 = toX(s.start);
        const x1 = toX(s.end);
        if (x1 - x0 < 0.5) return null;
        if (s.kind === "work") {
          return (
            <path
              key={i}
              d={beatPath(x0, x1, y, amp, density, Math.round(s.start / 60000))}
              fill="none"
              stroke={COLORS.work}
              strokeWidth={1.8}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              filter={`url(#${id}-glow)`}
              className={animated ? "dp-pulse-beat" : undefined}
            />
          );
        }
        const dash = s.kind === "future" ? "2 6" : s.kind === "idle" || s.kind === "auto_break" ? "1.5 4" : undefined;
        return (
          <line
            key={i}
            x1={x0}
            x2={x1}
            y1={y}
            y2={y}
            stroke={COLORS[s.kind]}
            strokeWidth={s.kind === "break" ? 2 : 1.6}
            strokeDasharray={dash}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}

      {goalAt !== undefined && goalAt !== null && goalAt >= windowStart && goalAt <= windowEnd ? (
        <g>
          <line x1={toX(goalAt)} x2={toX(goalAt)} y1={4} y2={plotH - 4} stroke="#FAAC36" strokeDasharray="3 4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <text x={toX(goalAt) + 6} y={12} fill="#FAAC36" fontSize={11} className="tabular">
            {goalLabel}
          </text>
        </g>
      ) : null}

      {nowX !== null ? (
        <g>
          <circle cx={nowX} cy={y} r={14} fill={`url(#${id}-now)`} className={animated ? "dp-pulse-now" : undefined} />
          <circle cx={nowX} cy={y} r={4} fill="#FA6436" stroke="#ffd2bf" strokeWidth={1.5} />
        </g>
      ) : null}

      {showAxis && axisLabels
        ? axisLabels.map((a, i) => (
            <text
              key={i}
              x={toX(a.at)}
              y={height - 4}
              fill="#7d7672"
              fontSize={11}
              textAnchor={i === 0 ? "start" : i === axisLabels.length - 1 ? "end" : "middle"}
              className="tabular"
            >
              {a.label}
            </text>
          ))
        : null}
    </svg>
  );
}

/** Compact status-only pulse for roster rows and health lists. */
export function PulseStatus({
  status,
  width = 96,
  height = 20,
  className,
}: {
  status: "working" | "on_break" | "auto_break" | "idle" | "offline" | "not_started" | "on_leave" | "healthy" | "degraded";
  width?: number;
  height?: number;
  className?: string;
}) {
  const y = height / 2;
  const label = `Status: ${status.replace("_", " ")}`;
  if (status === "working" || status === "healthy" || status === "degraded") {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} role="img" aria-label={label}>
        <path
          d={beatPath(0, width, y, height * 0.45, 26, width)}
          fill="none"
          stroke={status === "degraded" ? "#FAAC36" : "#FA6436"}
          strokeWidth={1.5}
          strokeLinejoin="round"
          className="dp-pulse-beat"
        />
      </svg>
    );
  }
  const stroke = status === "on_break" ? "#9d9894" : status === "auto_break" || status === "idle" ? "#A78BFA" : "#3a3330";
  const dash = status === "on_break" ? undefined : "1.5 4";
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} role="img" aria-label={label}>
      <line x1={0} x2={width} y1={y} y2={y} stroke={stroke} strokeWidth={1.5} strokeDasharray={dash} strokeLinecap="round" />
    </svg>
  );
}
