"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarRange, Check, ChevronLeft, ChevronRight, Info, Siren, X } from "lucide-react";
import { addDays, startOfWeek } from "@dreampulse/core";
import { Button, Checkbox, Field, Switch, Textarea, cn, toast } from "@dreampulse/ui";
import { FormError } from "@/components/forms/form-error";
import { previewLeave, requestLeave, type LeavePreview } from "@/lib/actions/requests";

export type PlannerType = { id: string; name: string; color: string; paid: boolean; notice: number; annual: number; left: number | null; allowEmergency: boolean; maxDays: number | null };
type Busy = { starts_on: string; ends_on: string; status: string; color: string; name: string };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const fmt = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const isWeekend = (d: string) => [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay());
const monthOf = (d: string) => d.slice(0, 7);
const shiftMonth = (m: string, by: number) => {
  const [y, mm] = m.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, mm - 1 + by, 1)).toISOString().slice(0, 7);
};

const FLAG_TEXT: Record<LeavePreview["flags"][number], (t: PlannerType, p: LeavePreview) => string> = {
  short_notice: (t, p) => `${t.name} needs ${t.notice} days' notice. Regular requests can start from ${fmt(p.earliest_regular)}.`,
  over_balance: (_t, p) => `That is ${p.days} days but you have ${Math.max(0, p.entitled - p.used - p.pending)} left (including pending requests).`,
  too_long: (t) => `${t.name} allows at most ${t.maxDays} days in one request.`,
  past_dates: () => "These dates are in the past.",
};

export function LeavePlanner({ companyId, today, types, holidays, busy }: { companyId: string; today: string; types: PlannerType[]; holidays: { on_date: string; name: string }[]; busy: Busy[] }) {
  const router = useRouter();
  const [month, setMonth] = useState(monthOf(today));
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [half, setHalf] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<LeavePreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, send] = useTransition();

  const type = types.find((t) => t.id === typeId) ?? types[0];
  const holidayOn = useMemo(() => new Map(holidays.map((h) => [h.on_date, h.name])), [holidays]);
  const earliest = addDays(today, type?.notice ?? 0);
  const oldest = addDays(today, -30);
  const lo = start && (end ?? hover) ? ([start, end ?? hover!].sort()[0] as string) : start;
  const hi = start && (end ?? hover) ? ([start, end ?? hover!].sort()[1] as string) : start;
  const single = !!start && (!end || end === start);

  // Policy check whenever the selection or type changes (the server is the source of truth).
  useEffect(() => {
    if (!start || !type) return;
    const from = end && end < start ? end : start;
    const to = end && end > start ? end : start;
    let live = true;
    previewLeave({ company: companyId, leave_type: type.id, starts_on: from, ends_on: half && from === to ? from : to, half_day: half && from === to }).then((res) => {
      if (!live) return;
      if (res.ok) {
        setPreview(res.data);
        setPreviewError(null);
      } else {
        setPreview(null);
        setPreviewError(res.error);
      }
    });
    return () => {
      live = false;
    };
  }, [companyId, type, start, end, half]);

  const pick = (d: string) => {
    setError(null);
    if (!start || (start && end)) {
      setStart(d);
      setEnd(null);
      setPreview(null);
      setEmergency(false);
      return;
    }
    setEnd(d);
    if (d !== start) setHalf(false);
  };
  const clear = () => {
    setStart(null);
    setEnd(null);
    setPreview(null);
    setHalf(false);
    setEmergency(false);
  };

  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = `${month}-01`;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const gridStart = startOfWeek(first);
  const weeks = Math.ceil((((new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7) + daysInMonth) / 7);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`));

  const flags = preview?.flags ?? [];
  const needsEmergency = flags.length > 0;
  const blocked = !!preview?.overlap || (needsEmergency && !type?.allowEmergency) || (preview !== null && preview.days <= 0);
  const canSend = !!start && !!preview && !blocked && (!needsEmergency || (emergency && reason.trim().length >= 15));

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      {/* Calendar */}
      <section className="card overflow-hidden" aria-label="Choose your leave dates">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="display text-xl text-fg">{monthLabel}</h2>
            <p className="text-xs text-muted">{start ? (end ? "Dates selected. Click a day to start again." : "Now click the last day.") : "Click your first day off."}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon-sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} disabled={month <= monthOf(oldest)}>
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMonth(monthOf(today))}>
              Today
            </Button>
            <Button variant="secondary" size="icon-sm" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= shiftMonth(monthOf(today), 14)}>
              <ChevronRight />
            </Button>
          </div>
        </header>
        <div className="grid grid-cols-7 gap-1 p-3 sm:p-4" role="grid" aria-label={`Leave calendar for ${monthLabel}`} onMouseLeave={() => setHover(null)}>
          {WEEKDAYS.map((d) => (
            <div key={d} role="columnheader" className="pb-1 text-center text-[11px] font-medium tracking-wide text-faint uppercase">
              {d}
            </div>
          ))}
          {Array.from({ length: weeks * 7 }, (_, i) => {
            const d = addDays(gridStart, i);
            const inMonth = monthOf(d) === month;
            const weekend = isWeekend(d);
            const holiday = holidayOn.get(d);
            const mine = busy.find((b) => b.starts_on <= d && b.ends_on >= d);
            const tooOld = d < oldest;
            const inNotice = d >= today && d < earliest;
            const selected = !!lo && !!hi && d >= lo && d <= hi;
            const edge = d === lo || d === hi;
            const label = [fmt(d, { weekday: "long", day: "numeric", month: "long" }), holiday && `${holiday} (holiday)`, weekend && "weekend", mine && `${mine.name} ${mine.status}`, inNotice && "inside notice period"].filter(Boolean).join(", ");
            return (
              <button
                key={d}
                type="button"
                role="gridcell"
                aria-label={label}
                aria-selected={selected}
                disabled={tooOld || !inMonth}
                onClick={() => pick(d)}
                onMouseEnter={() => start && !end && setHover(d)}
                onFocus={() => start && !end && setHover(d)}
                className={cn(
                  "group relative flex aspect-square min-h-11 flex-col items-start justify-between rounded-xl border p-1.5 text-left text-xs transition-[background-color,border-color,transform] duration-150 sm:min-h-16 sm:p-2",
                  "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                  !inMonth && "invisible",
                  inMonth && "border-transparent bg-surface-2/60 hover:-translate-y-px hover:border-border-strong hover:bg-surface-2",
                  (weekend || holiday) && inMonth && "bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(255,255,255,.025)_6px_12px)] text-muted",
                  inNotice && !selected && "border-accent/25 bg-accent/[.06]",
                  tooOld && "cursor-not-allowed opacity-35",
                  selected && "border-primary/40 bg-primary/15 hover:bg-primary/20",
                  edge && "border-primary bg-primary/25",
                  d === today && "ring-1 ring-primary/70 ring-inset",
                )}
              >
                <span className={cn("tabular", d === today ? "font-semibold text-primary" : inMonth ? "text-fg" : "text-faint", (weekend || holiday) && "text-muted")}>{Number(d.slice(8))}</span>
                {holiday ? <span className="w-full truncate text-[10px] text-violet">{holiday}</span> : null}
                {mine ? (
                  <span className={cn("h-1.5 w-full rounded-full", mine.status === "pending" && "opacity-60")} style={{ background: mine.color }} title={`${mine.name} · ${mine.status}`} />
                ) : null}
              </button>
            );
          })}
        </div>
        <footer className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border px-5 py-3 text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-primary bg-primary/25" />Your selection</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-accent/40 bg-accent/10" />Inside notice ({type?.notice ?? 0}d) · emergency only</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[repeating-linear-gradient(135deg,#3a3330_0_2px,transparent_2px_4px)]" />Weekend or holiday · not counted</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-success" />Your existing leave</span>
        </footer>
      </section>

      {/* Request panel */}
      <aside className="card flex flex-col p-5 xl:sticky xl:top-20 xl:self-start" aria-label="Leave request">
        <h2 className="text-sm font-medium text-fg">Leave type</h2>
        <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Leave type">
          {types.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={t.id === typeId}
              onClick={() => {
                setTypeId(t.id);
                setEmergency(false);
              }}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                t.id === typeId ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2/50 hover:border-border-strong",
              )}
            >
              <span className="flex items-center gap-2 text-sm text-fg">
                <span className="size-2 rounded-full" style={{ background: t.color }} aria-hidden="true" />
                <span className="truncate">{t.name}</span>
              </span>
              <span className="mt-0.5 block text-[11px] text-muted">
                {t.left !== null ? `${t.left} days left` : t.paid ? "Paid" : "Unpaid"} · {t.notice ? `${t.notice}d notice` : "no notice"}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-border bg-surface-2/50 p-4">
          {start ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] tracking-wide text-faint uppercase">Your dates</p>
                  <p className="display mt-1 text-lg text-fg">
                    {fmt(lo!)}
                    {hi && hi !== lo ? ` – ${fmt(hi)}` : ""}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    {preview ? `${preview.days} working day${preview.days === 1 ? "" : "s"}` : "Checking…"}
                    {preview && type?.paid && type.annual > 0 ? ` · ${preview.remaining_after} left after` : ""}
                  </p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Clear dates" onClick={clear}>
                  <X />
                </Button>
              </div>
              {single ? (
                <label className="mt-3 flex items-center gap-2.5 text-sm text-fg">
                  <Checkbox checked={half} onChange={(e) => setHalf(e.target.checked)} /> Half day
                </label>
              ) : null}
            </>
          ) : (
            <div className="flex items-center gap-3 text-sm text-muted">
              <CalendarRange className="size-5 shrink-0" aria-hidden="true" /> Pick dates on the calendar to check them against the policy.
            </div>
          )}
        </div>

        {start && preview ? (
          <ul className="mt-4 space-y-2 text-sm" aria-live="polite">
            <Check_ ok={!flags.includes("short_notice") && !flags.includes("past_dates")} label={type?.notice ? `${type.notice} days' notice` : "No notice needed"} />
            {type?.paid && type.annual > 0 ? <Check_ ok={!flags.includes("over_balance")} label={`Within balance (${Math.max(0, preview.entitled - preview.used - preview.pending)} available)`} /> : null}
            {type?.maxDays ? <Check_ ok={!flags.includes("too_long")} label={`Up to ${type.maxDays} days per request`} /> : null}
            <Check_ ok={!preview.overlap} label="No overlap with your other leave" />
          </ul>
        ) : null}
        {previewError ? <p className="mt-3 text-sm text-danger">{previewError}</p> : null}

        {needsEmergency && preview && !preview.overlap ? (
          <div className="mt-4 rounded-xl border border-accent/30 bg-accent/[.07] p-4">
            <p className="flex items-start gap-2 text-sm text-fg">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{flags.map((f) => FLAG_TEXT[f](type!, preview)).join(" ")}</span>
            </p>
            {type?.allowEmergency ? (
              <label className="mt-3 flex items-center justify-between gap-3 text-sm text-fg">
                <span className="flex items-center gap-2"><Siren className="size-4 text-accent" aria-hidden="true" /> Send as an emergency</span>
                <Switch checked={emergency} onCheckedChange={setEmergency} aria-label="Send as an emergency" />
              </label>
            ) : (
              <p className="mt-2 text-xs text-muted">{type?.name} cannot be requested as an emergency. Choose other dates or another type.</p>
            )}
          </div>
        ) : null}

        <div className="mt-4">
          <FormError message={error} />
          <Field
            label={emergency ? "What happened?" : "Note for your admin"}
            htmlFor="leave-reason"
            hint={emergency ? `Required. Your admin sees this with the request (${reason.trim().length}/15+).` : "Optional"}
          >
            <Textarea id="leave-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={emergency ? "e.g. Family medical emergency, I need to travel today." : ""} />
          </Field>
        </div>

        <Button
          className="mt-4 w-full"
          size="lg"
          variant={emergency ? "danger" : "primary"}
          disabled={!canSend}
          loading={sending}
          onClick={() =>
            send(async () => {
              setError(null);
              const res = await requestLeave({ company: companyId, leave_type: type!.id, starts_on: lo!, ends_on: half ? lo! : hi!, half_day: half && single, reason, emergency });
              if (res.ok) {
                toast.success(res.message ?? "Sent");
                clear();
                setReason("");
                router.refresh();
              } else setError(res.fieldErrors?.reason ?? res.error);
            })
          }
        >
          {emergency ? <Siren /> : <Check />} {emergency ? "Send emergency request" : "Send request"}
        </Button>
        <p className="mt-3 flex items-start gap-2 text-xs text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Weekends and company holidays are not counted. Your admin decides whether approved leave is paid or unpaid, and you’re notified either way.
        </p>
      </aside>
    </div>
  );
}

function Check_({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={cn("flex items-center gap-2", ok ? "text-fg" : "text-accent")}>
      <span className={cn("flex size-5 items-center justify-center rounded-full", ok ? "bg-success/15 text-success" : "bg-accent/15 text-accent")} aria-hidden="true">
        {ok ? <Check className="size-3" /> : <AlertTriangle className="size-3" />}
      </span>
      {label}
      <span className="sr-only">{ok ? "(passes)" : "(outside policy)"}</span>
    </li>
  );
}
