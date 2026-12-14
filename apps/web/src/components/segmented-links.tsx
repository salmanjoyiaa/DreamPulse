import Link from "next/link";
import { cn } from "@dreampulse/ui";

/** Segmented control whose items are links, so tabs live in the URL and render on the server. */
export function SegmentedLinks({ items, active, label, className }: { items: { href: string; label: string; value: string; count?: number }[]; active: string; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("inline-flex items-center gap-1 rounded-[12px] border border-border bg-surface-2 p-1", className)}>
      {items.map((it) => {
        const on = it.value === active;
        return (
          <Link
            key={it.value}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-[9px] border px-4 text-sm font-medium transition-colors",
              on ? "border-border-strong bg-[#2a2420] text-fg" : "border-transparent text-muted hover:text-fg",
            )}
          >
            {it.label}
            {it.count ? <span className={cn("rounded-full px-1.5 text-[11px] tabular", on ? "bg-primary/20 text-[#ff8a5c]" : "bg-white/[.06]")}>{it.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
