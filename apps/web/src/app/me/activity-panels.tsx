import { AppWindow, Globe } from "lucide-react";
import { hm, percent } from "@dreampulse/core";
import { EmptyState, Panel, Progress, Tooltip } from "@dreampulse/ui";
import { BrandIcon, appLabel } from "@/components/brand-icon";

export type UsageRow = { name: string; seconds: number };

/** Ranked list of apps or websites with their time and share. */
export function UsagePanel({ kind, rows, range, tracked }: { kind: "apps" | "sites"; rows: UsageRow[]; range: string; tracked: boolean }) {
  const total = rows.reduce((s, r) => s + r.seconds, 0);
  const apps = kind === "apps";
  return (
    <Panel title={apps ? "Most used apps" : "Most used websites"} subtitle={total ? `${hm(total)} · ${range.toLowerCase()}` : range}>
      {rows.length === 0 ? (
        <EmptyState
          icon={apps ? <AppWindow /> : <Globe />}
          title={tracked ? "Nothing recorded yet" : apps ? "App names are not recorded" : "Websites are not recorded"}
          description={tracked ? "It fills in while you work with the desktop app." : "Your company has this turned off."}
          className="py-8"
        />
      ) : (
        <ul className="space-y-4">
          {rows.slice(0, 7).map((r) => (
            <li key={r.name} className="flex items-center gap-3">
              <BrandIcon name={r.name} size={32} />
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex justify-between gap-3 text-[13.5px]">
                  <span className="truncate text-fg">{apps ? appLabel(r.name) : r.name}</span>
                  <span className="shrink-0 text-muted tabular">
                    {hm(r.seconds)} <span className="text-faint">· {percent(r.seconds, total)}%</span>
                  </span>
                </div>
                <Progress value={r.seconds} max={rows[0]!.seconds} label={`${r.name} time`} height={4} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export type ActivitySlot = { label: string; end: string; active: number; seconds: number };

/** Keyboard and mouse activity per half hour. One hue; empty slots stay as a faint track. */
export function ActivityMonitor({ slots, coverage }: { slots: ActivitySlot[]; coverage: number | null }) {
  const any = slots.some((s) => s.seconds > 0);
  return (
    <Panel title="Activity monitor" subtitle="Share of each half hour with keyboard or mouse input" action={coverage === null ? null : <span className="display text-xl text-fg tabular">{coverage}%</span>}>
      {!any ? (
        <EmptyState title="No activity recorded today" description="Bars appear here every few minutes while you work." className="py-8" />
      ) : (
        <>
          <ul className="flex h-32 items-end gap-[3px]" aria-label="Activity per half hour">
            {slots.map((s) => {
              const pct = s.seconds ? Math.round((s.active / s.seconds) * 100) : 0;
              return (
                <Tooltip key={s.label} content={s.seconds ? `${s.label}–${s.end}: ${pct}% active` : `${s.label}–${s.end}: not working`}>
                  <li tabIndex={0} className="group relative h-full min-w-0 flex-1 rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-primary/60" aria-label={`${s.label}: ${s.seconds ? `${pct}% active` : "not working"}`}>
                    <span className="absolute inset-x-0 bottom-0 h-full rounded-[4px] bg-white/[.03] transition-colors group-hover:bg-white/[.07]" />
                    {s.seconds ? <span className="absolute inset-x-0 bottom-0 rounded-t-[4px] bg-[#F0643A] transition-opacity group-hover:opacity-85" style={{ height: `${Math.max(3, pct)}%` }} /> : null}
                  </li>
                </Tooltip>
              );
            })}
          </ul>
          <div className="mt-2 flex justify-between text-[11px] text-faint tabular" aria-hidden="true">
            <span>{slots[0]!.label}</span>
            <span>{slots[Math.floor(slots.length / 2)]!.label}</span>
            <span>{slots.at(-1)!.end}</span>
          </div>
        </>
      )}
    </Panel>
  );
}
