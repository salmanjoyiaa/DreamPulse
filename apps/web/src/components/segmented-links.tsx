import Link from "next/link";
import { cn } from "@dreampulse/ui";

/** Segmented control whose items are links, so tabs live in the URL and render on the server. */
export function SegmentedLinks({ items, active, label, className }: { items: { href: string; label: string; value: string; count?: number }[]; active: string; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("inline-flex items-center gap-1 max-w-full overflow-x-auto rounded-[11px] border border-border bg-white/[.03] p-[3px] [scrollbar-width:none]", className)}>
      {items.map((it) => {
        const on = it.value === active;
        return (
          <Link
            key={it.value}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
              on ? "border-white/10 bg-white/[.1] text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]" : "border-transparent text-muted hover:text-fg",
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
