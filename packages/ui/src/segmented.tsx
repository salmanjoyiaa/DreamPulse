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
      className={cn("inline-flex items-center gap-1 rounded-[12px] border border-border bg-surface-2 p-1", className)}
    >
      {items.map((it) => (
        <ToggleGroup.Item
          key={it.value}
          value={it.value}
          disabled={it.disabled}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[9px] border border-transparent font-medium text-muted transition-colors outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/60 disabled:opacity-40 data-[state=on]:border-border-strong data-[state=on]:bg-[#2a2420] data-[state=on]:text-fg",
            size === "md" ? "h-9 px-4 text-sm" : "h-7 px-3 text-[13px]",
          )}
        >
          {it.label}
          {typeof it.count === "number" ? <span className="tabular text-faint">{it.count}</span> : null}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
