"use client";
import { parseHHMM } from "@dreampulse/core";
import { Field, Input, cn } from "@dreampulse/ui";

export type ShiftValues = { name: string; starts_at: string; ends_at: string; break_minutes: number; weekdays: number[] };
export const NEW_SHIFT: ShiftValues = { name: "", starts_at: "09:00", ends_at: "17:30", break_minutes: 30, weekdays: [1, 2, 3, 4, 5] };

const DAYS: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const PRESETS: [string, string, string][] = [["Morning", "06:00", "14:00"], ["Day", "09:00", "17:30"], ["Evening", "14:00", "22:00"], ["Night", "22:00", "06:00"]];

/** "8 h of work a day, plus a 30 min break" for the chosen times. */
function summary(v: ShiftValues): string {
  if (!v.starts_at || !v.ends_at) return "";
  const start = parseHHMM(v.starts_at);
  const end = parseHHMM(v.ends_at);
  const overnight = end <= start;
  const net = Math.max(0, end - start + (overnight ? 1440 : 0) - v.break_minutes);
  const h = Math.floor(net / 60);
  const m = net % 60;
  return `${h} h${m ? ` ${m} min` : ""} of work a day${v.break_minutes ? `, plus a ${v.break_minutes} min break` : ""}${overnight ? " · ends the next day" : ""}`;
}

/** Name, start and end time, break and days. Used by the Shifts page and the "+ New shift" pop-up. */
export function ShiftFields({ value: v, onChange, idPrefix = "sh" }: { value: ShiftValues; onChange: (v: ShiftValues) => void; idPrefix?: string }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Start from a common shift">
        {PRESETS.map(([name, starts_at, ends_at]) => {
          const on = v.starts_at === starts_at && v.ends_at === ends_at;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...v, starts_at, ends_at, name: !v.name || PRESETS.some(([n]) => n === v.name) ? name : v.name })}
              className={cn("rounded-lg border px-3 py-1.5 text-left transition-colors", on ? "border-primary/40 bg-copper" : "border-border hover:border-border-strong")}
            >
              <span className="block text-[13px] text-fg">{name}</span>
              <span className="block text-[11px] text-muted tabular">
                {starts_at}–{ends_at}
              </span>
            </button>
          );
        })}
      </div>
      <Field label="Name" htmlFor={`${idPrefix}-name`}>
        <Input id={`${idPrefix}-name`} value={v.name} onChange={(e) => onChange({ ...v, name: e.target.value })} required minLength={2} maxLength={60} placeholder="Day" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Starts" htmlFor={`${idPrefix}-start`}>
          <Input id={`${idPrefix}-start`} type="time" value={v.starts_at} onChange={(e) => onChange({ ...v, starts_at: e.target.value })} required />
        </Field>
        <Field label="Ends" htmlFor={`${idPrefix}-end`}>
          <Input id={`${idPrefix}-end`} type="time" value={v.ends_at} onChange={(e) => onChange({ ...v, ends_at: e.target.value })} required />
        </Field>
        <Field label="Break (min)" htmlFor={`${idPrefix}-break`}>
          <Input id={`${idPrefix}-break`} type="number" min={0} max={240} value={v.break_minutes} onChange={(e) => onChange({ ...v, break_minutes: Number(e.target.value) })} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-fg">Days</legend>
        <div className="flex gap-1.5">
          {DAYS.map(([d, label]) => {
            const on = v.weekdays.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...v, weekdays: on ? v.weekdays.filter((x) => x !== d) : [...v.weekdays, d] })}
                className={cn("h-9 min-w-0 flex-1 rounded-lg border text-xs transition-colors", on ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <p className="text-[13px] text-muted" aria-live="polite">
        {summary(v)}
      </p>
    </div>
  );
}
