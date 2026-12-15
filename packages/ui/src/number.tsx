"use client";
import NumberFlow, { type Format } from "@number-flow/react";

/** Digits roll to their new value when live data changes. Honours prefers-reduced-motion. */
export function AnimatedNumber({ value, format, prefix, suffix, className }: { value: number; format?: Format; prefix?: string; suffix?: string; className?: string }) {
  return <NumberFlow value={value} format={format} prefix={prefix} suffix={suffix} locales="en-US" className={className} style={{ lineHeight: 1 }} willChange />;
}
