"use client";
import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS = { fill: "#8b8b94", fontSize: 12 };
const GRID = "#222227";

function ChartTooltip({ active, payload, label, format }: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; dataKey?: string }[];
  label?: string | number;
  format?: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-pop rounded-lg px-3 py-2 text-xs">
      <p className="mb-1 text-[#a1a1aa]">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-[#f8f7f6]">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-[#a1a1aa]">{p.name}</span>
          <span className="tabular ml-auto">{typeof p.value === "number" && format ? format(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * Area trend with an optional dashed comparison series and a "now" marker.
 * Used for attendance coverage, MRR, members/devices and project burn.
 */
export function AreaTrend<T extends object>({
  data,
  x,
  y,
  yName,
  compare,
  compareName,
  height = 300,
  nowX,
  budget,
  format: formatFn,
  unit,
  prefix,
  yTicks,
  ariaLabel,
}: {
  data: T[];
  x: keyof T & string;
  y: keyof T & string;
  yName: string;
  compare?: keyof T & string;
  compareName?: string;
  height?: number;
  nowX?: string | number;
  budget?: number;
  /** Client-only formatter. From a server component pass `unit` instead (functions cannot cross the boundary). */
  format?: (v: number) => string;
  /** Suffix for axis ticks and tooltip values, e.g. "h". */
  unit?: string;
  /** Prefix for values, e.g. "$". Values of 10,000 and more are shortened to "12.4k". */
  prefix?: string;
  yTicks?: number[];
  ariaLabel: string;
}) {
  const format =
    formatFn ??
    (unit || prefix
      ? (v: number) => `${prefix ?? ""}${Math.abs(v) >= 10_000 ? `${(v / 1000).toFixed(1)}k` : v.toLocaleString("en-US")}${unit ?? ""}`
      : undefined);
  const id = React.useId().replace(/:/g, "");
  const nowPoint = nowX !== undefined ? data.find((d) => d[x] === nowX) : undefined;
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FA6436" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#FA6436" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} strokeDasharray="2 6" vertical={false} />
          <XAxis dataKey={x as string} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="equidistantPreserveStart" minTickGap={24} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} ticks={yTicks} tickFormatter={format} width={64} allowDecimals={false} />
          <Tooltip content={<ChartTooltip format={format} />} cursor={{ stroke: "#3f3f46", strokeDasharray: "3 3" }} />
          {compare ? (
            <Line type="monotone" dataKey={compare as string} name={compareName} stroke="#8b8b94" strokeWidth={2} strokeDasharray="4 5" dot={false} isAnimationActive={false} />
          ) : null}
          <Area type="monotone" dataKey={y as string} name={yName} stroke="#FA8A52" strokeWidth={2.2} fill={`url(#${id}-fill)`} isAnimationActive={false} connectNulls={false} />
          {budget !== undefined ? <ReferenceLine y={budget} stroke="#a1a1aa" strokeDasharray="5 5" /> : null}
          {nowX !== undefined ? <ReferenceLine x={nowX} stroke="#FA6436" strokeOpacity={0.6} strokeDasharray="3 4" /> : null}
          {nowPoint && typeof nowPoint[y] === "number" ? (
            <ReferenceDot x={nowX} y={nowPoint[y] as number} r={6} fill="#17171a" stroke="#FA6436" strokeWidth={2.5} />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export type DonutSlice = { name: string; value: number; color: string };

export function Donut({
  data,
  size = 200,
  thickness = 22,
  center,
  ariaLabel,
}: {
  data: DonutSlice[];
  size?: number;
  thickness?: number;
  center?: React.ReactNode;
  ariaLabel: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = total > 0 ? data.filter((d) => d.value > 0) : [{ name: "None", value: 1, color: "#26262b" }];
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={shown}
            dataKey="value"
            nameKey="name"
            innerRadius={size / 2 - thickness}
            outerRadius={size / 2}
            paddingAngle={shown.length > 1 ? 2 : 0}
            cornerRadius={4}
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={false}
          >
            {shown.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>
    </div>
  );
}

export function WeekBars({
  data,
  highlight,
  height = 220,
  ariaLabel,
}: {
  data: { label: string; hours: number }[];
  highlight?: string;
  height?: number;
  ariaLabel: string;
}) {
  const id = React.useId().replace(/:/g, "");
  return (
    <div style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 24, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`${id}-hi`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FAAC36" />
              <stop offset="100%" stopColor="#FA6436" />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <Bar
            dataKey="hours"
            radius={[8, 8, 8, 8]}
            maxBarSize={44}
            isAnimationActive={false}
            label={{ position: "top", fill: "#a1a1aa", fontSize: 12, formatter: (v: unknown) => (Number(v) > 0 ? `${Number(v).toFixed(1)}h` : "") }}
          >
            {data.map((d) => (
              <Cell key={d.label} fill={d.label === highlight ? `url(#${id}-hi)` : "#333338"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Worked hours per day as bars, with the scheduled hours as a tick across each bar. Reads well from one day to a month. */
export function DayBars({ data, height = 260, ariaLabel }: { data: { label: string; hours: number; goal: number }[]; height?: number; ariaLabel: string }) {
  return (
    <div style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="equidistantPreserveStart" minTickGap={16} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}h`} width={64} />
          <Tooltip content={<ChartTooltip format={(v) => `${v.toLocaleString("en-US")}h`} />} cursor={{ fill: "rgba(255,255,255,.03)" }} />
          <Bar dataKey="hours" name="Worked" fill="#F0643A" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          <Line
            dataKey="goal"
            name="Scheduled"
            stroke="none"
            legendType="none"
            isAnimationActive={false}
            activeDot={false}
            dot={(d: { cx?: number; cy?: number; index?: number; value?: number }) =>
              d.value ? <line key={d.index} x1={(d.cx ?? 0) - 22} x2={(d.cx ?? 0) + 22} y1={d.cy} y2={d.cy} stroke="#d4d4d8" strokeWidth={2} strokeLinecap="round" /> : <g key={d.index} />
            }
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StackedBars({
  data,
  keys,
  height = 220,
  ariaLabel,
}: {
  data: Record<string, string | number>[];
  keys: { key: string; name: string; color: string }[];
  height?: number;
  ariaLabel: string;
}) {
  return (
    <div style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip format={(v) => `${(v / 3600).toFixed(1)}h`} />} cursor={{ fill: "rgba(255,255,255,.03)" }} />
          {keys.map((k, i) => (
            <Bar key={k.key} dataKey={k.key} name={k.name} stackId="a" fill={k.color} maxBarSize={44} isAnimationActive={false}
              radius={i === keys.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Member × hour heatmap. Darker means less active time. */
export function Heatmap({
  rows,
  hours,
  ariaLabel,
}: {
  rows: { label: string; values: number[] }[];
  hours: number[];
  ariaLabel: string;
}) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const color = (v: number) => {
    if (v <= 0) return "#17171b";
    const t = v / max;
    if (t > 0.8) return "#f2673a";
    if (t > 0.6) return "#c8552f";
    if (t > 0.4) return "#8f3f25";
    if (t > 0.2) return "#5e2c1c";
    return "#3a2219";
  };
  return (
    <div role="img" aria-label={ariaLabel} className="w-full overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="w-20 pr-2 text-left font-normal whitespace-nowrap text-muted">
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td key={i} className="h-6 min-w-6 rounded-[4px]" style={{ background: color(v) }} title={`${hours[i]}:00 · ${Math.round(v / 60)} min`} />
              ))}
            </tr>
          ))}
          <tr>
            <td />
            {hours.map((h) => (
              <td key={h} className="pt-1 text-center text-faint tabular">
                {h}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
