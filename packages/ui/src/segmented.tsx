"use client";
import { ToggleGroup } from "radix-ui";
import * as React from "react";
import { cn } from "./cn";

export type SegmentItem = { value: string; label: React.ReactNode; count?: number; disabled?: boolean };

/** Pill segmented control (Day/Week/Month, People/Teams/Departments, All/Flagged/Skipped). */
export function Segmented({
  value,
  onValueChange,
  items,
  className,
  size = "md",
  "aria-label": ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  items: SegmentItem[];
  className?: string;
  size?: "sm" | "md";
  "aria-label": string;
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v)}
      aria-label={ariaLabel}
      className={cn("inline-flex items-center gap-1 rounded-[11px] border border-border bg-white/[.03] p-[3px]", className)}
    >
      {items.map((it) => (
        <ToggleGroup.Item
          key={it.value}
          value={it.value}
          disabled={it.disabled}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg whitespace-nowrap border border-transparent font-medium text-muted transition-colors outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/60 disabled:opacity-40 data-[state=on]:border-white/10 data-[state=on]:bg-white/[.1] data-[state=on]:text-fg data-[state=on]:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
            size === "md" ? "h-[30px] px-3 text-[13px]" : "h-[26px] px-2.5 text-xs",
          )}
        >
          {it.label}
          {typeof it.count === "number" ? <span className="tabular text-faint">{it.count}</span> : null}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
