import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import * as React from "react";
import { cn } from "./cn";
import { IconTile } from "./display";
import { AnimatedNumber } from "./number";
import { Sparkline } from "./sparkline";

export type StatTone = "up" | "warn" | "down" | "muted";
const TONE: Record<StatTone, { text: string; spark: string; icon: React.ReactNode }> = {
  up: { text: "text-success", spark: "#34D399", icon: <ArrowUpRight /> },
  warn: { text: "text-accent", spark: "#FAAC36", icon: <AlertTriangle /> },
  down: { text: "text-[#ff8fae]", spark: "#F0517A", icon: <ArrowDownRight /> },
  muted: { text: "text-muted", spark: "#A1A1AA", icon: null },
};

/** KPI tile. Numeric values roll when they change; `trend` draws a quiet sparkline along the bottom edge. */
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
    <div className={cn("card group relative flex min-h-[128px] flex-col overflow-hidden p-4 hover:-translate-y-px", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] text-muted">{label}</p>
        {icon ? <IconTile className="size-7 rounded-md transition-colors group-hover:text-fg [&_svg]:size-3.5">{icon}</IconTile> : null}
      </div>
      <p className="mt-2.5 flex h-7 items-center text-[23px] sm:text-[27px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-fg">
        {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
        {suffix ? <span className="mt-1.5 ml-1.5 text-sm font-normal tracking-normal text-muted">{suffix}</span> : null}
      </p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-3">
        {note ? (
          <p className={cn("flex min-w-0 items-center gap-1 text-pretty text-[12.5px] leading-snug [&_svg]:size-3.5 [&_svg]:shrink-0", TONE[tone].text)}>
            {TONE[tone].icon && (tone === "warn" || trend) ? <span aria-hidden="true">{TONE[tone].icon}</span> : null}
            <span className="min-w-0">{note}</span>
          </p>
        ) : (
          <span />
        )}
        {trend && trend.length > 1 ? <Sparkline values={trend} color={TONE[tone].spark} width={52} height={22} className="shrink-0 max-sm:hidden" /> : null}
      </div>
    </div>
  );
}
