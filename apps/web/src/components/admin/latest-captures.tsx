import Link from "next/link";
import { ArrowRight, Camera } from "lucide-react";
import { hhmm } from "@dreampulse/core";
import { Avatar, Button, EmptyState, Panel } from "@dreampulse/ui";
import { CaptureThumb } from "@/components/capture-thumb";
import { appLabel } from "@/components/brand-icon";

export type LatestCapture = { userId: string; name: string; avatar: string | null; url: string | null; at: string; app: string | null; domain: string | null; count: number };

/** The newest screenshot of each person today. The dashboard refreshes as new ones arrive. */
export function LatestCaptures({ items, tz, interval, on, className }: { items: LatestCapture[]; tz: string; interval: number | null; on: boolean; className?: string }) {
  return (
    <Panel
      className={className}
      title="Live screenshots"
      subtitle={on ? `Newest of each person today · every ${interval ?? 5} min from clock-in to clock-out` : "Screenshots are off"}
      action={<Button asChild variant="ghost" size="sm"><Link href="/app/captures">All screenshots <ArrowRight /></Link></Button>}
    >
      {!on ? (
        <EmptyState icon={<Camera />} title="Screenshots are off" description="Turn them on in Tracking settings." className="py-8" />
      ) : items.length === 0 ? (
        <EmptyState icon={<Camera />} title="No screenshots yet today" description="The first one arrives when someone clocks in on the desktop app." className="py-8" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {items.map((c) => (
            <li key={c.userId} className="group min-w-0">
              <Link href={`/app/captures?user=${c.userId}`} className="block rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-primary/70">
                <div className="transition-transform duration-300 group-hover:-translate-y-0.5">
                  <CaptureThumb url={c.url} skipped={null} alt={`Newest screenshot of ${c.name}, ${hhmm(c.at, tz)}`} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Avatar name={c.name} src={c.avatar} size={22} />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{c.name}</span>
                  <span className="shrink-0 text-xs text-muted tabular">{hhmm(c.at, tz)}</span>
                </div>
                <p className="mt-0.5 truncate pl-[30px] text-[11.5px] text-faint">
                  {[c.app ? appLabel(c.app) : null, c.domain].filter(Boolean).join(" · ") || "—"} · {c.count} today
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
