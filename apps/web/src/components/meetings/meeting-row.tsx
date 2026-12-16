import { formatInTz, hhmm } from "@dreampulse/core";
import { Chip, cn } from "@dreampulse/ui";
import { meetingService } from "@/lib/meeting-link";
import { StartsIn } from "./meeting-live";

/** Calendar-style date tile. */
export function DateTile({ at, tz, muted }: { at: number; tz: string; muted?: boolean }) {
  return (
    <span className={cn("grid w-[52px] shrink-0 overflow-hidden rounded-xl border text-center", muted ? "border-border opacity-60" : "border-border-strong")} aria-hidden="true">
      <span className={cn("py-0.5 text-[11px] font-medium", muted ? "bg-white/[.05] text-muted" : "bg-copper text-primary")}>{formatInTz(at, tz, { month: "short" })}</span>
      <span className="display bg-white/[.02] pt-0.5 text-xl leading-tight text-fg">{formatInTz(at, tz, { day: "numeric" })}</span>
      <span className="bg-white/[.02] pb-1 text-[11px] text-muted">{formatInTz(at, tz, { weekday: "short" })}</span>
    </span>
  );
}

/** One meeting: when, what, who, and whatever the page wants to offer on the right. */
export function MeetingRow({
  meeting: m,
  tz,
  now,
  sub,
  people,
  actions,
  compact,
  isNew,
}: {
  meeting: { title: string; agenda: string; startsAt: number; endsAt: number; joinUrl: string | null; cancelled: boolean };
  tz: string;
  now: number;
  sub?: React.ReactNode;
  people?: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
  isNew?: boolean;
}) {
  const over = m.endsAt <= now;
  return (
    <div className="flex flex-wrap items-start gap-4 sm:flex-nowrap">
      <DateTile at={m.startsAt} tz={tz} muted={over || m.cancelled} />
      <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <p className={cn("font-medium text-fg", m.cancelled && "text-muted line-through")}>{m.title}</p>
          {m.cancelled ? <Chip tone="danger">Cancelled</Chip> : isNew ? <Chip tone="primary">New</Chip> : null}
        </div>
        <p className="mt-0.5 text-sm text-muted tabular">
          {hhmm(m.startsAt, tz)}–{hhmm(m.endsAt, tz)}
          {m.cancelled || over ? null : (
            <>
              {" · "}
              <StartsIn startsAt={m.startsAt} endsAt={m.endsAt} renderedAt={now} />
            </>
          )}
          {m.joinUrl && !compact ? <> · {meetingService(m.joinUrl)}</> : null}
        </p>
        {sub ? <p className="mt-0.5 text-[13px] text-muted">{sub}</p> : null}
        {m.agenda && !compact ? <p className="mt-2 max-w-[65ch] text-sm whitespace-pre-line text-fg/90">{m.agenda}</p> : null}
        {people ? <div className="mt-3">{people}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2 self-center max-sm:w-full max-sm:pl-[68px]">{actions}</div> : null}
    </div>
  );
}
