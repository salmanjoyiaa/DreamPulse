import * as React from "react";
import { cn } from "./cn";
import { IconTile } from "./display";
import { Sparkline } from "./sparkline";

export type StatTone = "up" | "warn" | "down" | "muted";
const TONE: Record<StatTone, { text: string; spark: string }> = {
  up: { text: "text-success", spark: "#FA6436" },
  warn: { text: "text-accent", spark: "#FAAC36" },
  down: { text: "text-danger", spark: "#F0517A" },
  muted: { text: "text-muted", spark: "#FA6436" },
};

export function StatCard({
  label,
  value,
  suffix,
  note,
  tone = "muted",
  icon,
  trend,
  className,
}: {
  label: string;
  value: React.ReactNode;
  suffix?: React.ReactNode;
  note?: React.ReactNode;
  tone?: StatTone;
  icon?: React.ReactNode;
  trend?: number[];
  className?: string;
}) {
  return (
    <div className={cn("card flex min-h-[168px] flex-col justify-between p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {icon ? <IconTile>{icon}</IconTile> : null}
      </div>
      <p className="mt-3 truncate text-[34px] leading-none font-medium tracking-tight tabular text-fg">
        {value}
        {suffix ? <span className="ml-1 text-lg text-muted">{suffix}</span> : null}
      </p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className={cn("text-[13px] leading-snug", TONE[tone].text)}>
          {tone === "up" ? <span aria-hidden="true">▲ </span> : null}
          {note}
        </p>
        {trend && trend.length > 1 ? <Sparkline values={trend} color={TONE[tone].spark} className="shrink-0" /> : null}
      </div>
    </div>
  );
}
