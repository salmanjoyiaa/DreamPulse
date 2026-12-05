import type { ReactNode } from "react";

const tones: Record<string, string> = {
  working: "border-[color:var(--dp-success)]/40 text-[color:var(--dp-success)]",
  break: "border-[color:var(--dp-danger)]/40 text-[color:var(--dp-danger)]",
  auto_break: "border-[color:var(--dp-danger)]/35 text-[color:var(--dp-danger)]",
  offline: "border-white/15 text-[color:var(--dp-muted)]",
  leave: "border-red-400/40 text-red-300",
  default: "border-white/15 text-[color:var(--dp-warm-white)]",
};

export function StatusPill({
  tone = "default",
  children,
}: {
  tone?: keyof typeof tones | string;
  children: ReactNode;
}) {
  const cls = tones[tone] ?? tones.default;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${cls}`}>
      {children}
    </span>
  );
}
