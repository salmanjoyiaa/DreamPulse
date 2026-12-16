"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Select, Switch, toast } from "@dreampulse/ui";
import { applyPolicy, type PolicySettings } from "@/lib/actions/policy";

type BoolKey = { [K in keyof PolicySettings]: PolicySettings[K] extends boolean ? K : never }[keyof PolicySettings];

function Toggle({ k, label, hint, v, set, disabled }: { k: BoolKey; label: string; hint?: string; v: PolicySettings; set: (k: BoolKey, b: boolean) => void; disabled?: boolean }) {
  const id = `pol-${k}`;
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
      </label>
      <Switch id={id} checked={v[k]} onCheckedChange={(b) => set(k, b)} disabled={disabled} />
    </div>
  );
}

function Num({ id, label, value, onChange, min, max, unit }: { id: string; label: string; value: number; onChange: (n: number) => void; min: number; max: number; unit: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      <span className="flex items-center gap-2">
        <Input id={id} type="number" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-9 w-20 text-right tabular" />
        <span className="w-10 text-xs text-muted">{unit}</span>
      </span>
    </div>
  );
}

export function PolicyEditor({ companyId, initial, screenshotsAllowed }: { companyId: string; initial: PolicySettings; screenshotsAllowed: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const set = (k: BoolKey, b: boolean) => setV((x) => ({ ...x, [k]: b }));

  const save = () =>
    start(async () => {
      const r = await applyPolicy({ company: companyId, settings: v });
      if (r.ok) {
        toast.success(r.message ?? "Saved");
        router.refresh();
      } else toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error);
    });

  return (
    <div>
      <fieldset className="divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Screenshots</legend>
        <Toggle
          k="screenshots_enabled"
          label="Take screenshots"
          hint={screenshotsAllowed ? "One at clock-in, one at clock-out, and one at each interval while working. Employees see their own in their dashboard." : "Not included in your plan. Contact DreamPulse to turn screenshots on."}
          v={v}
          set={set}
          disabled={!screenshotsAllowed && !v.screenshots_enabled}
        />
        {v.screenshots_enabled ? (
          <>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <label htmlFor="pol-int" className="text-sm font-medium text-fg">
                One capture every
              </label>
              <div className="w-32">
                <Select id="pol-int" value={String(v.capture_interval_minutes)} onValueChange={(n) => setV((x) => ({ ...x, capture_interval_minutes: Number(n) }))} options={[5, 10, 15].map((n) => ({ value: String(n), label: `${n} min` }))} />
              </div>
            </div>
            <Num id="pol-ret" label="Delete captures after" value={v.retention_days} onChange={(n) => setV((x) => ({ ...x, retention_days: n }))} min={1} max={30} unit="days" />
            <div className="flex items-center justify-between py-3.5 text-sm">
              <span className="font-medium text-fg">Skip private and incognito windows</span>
              <span className="text-xs text-success">Always on</span>
            </div>
          </>
        ) : null}
      </fieldset>
      <fieldset className="mt-6 divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Activity</legend>
        <Toggle k="track_apps" label="Record app names" hint="Name and time only. Never keystrokes, window contents or clipboard." v={v} set={set} />
        <Toggle k="track_websites" label="Record website domains" hint="Domain only (example.com), never full addresses or page titles." v={v} set={set} />
        <Toggle k="work_window_only" label="Only while clocked in" v={v} set={set} />
      </fieldset>
      <fieldset className="mt-6 divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Idle and breaks</legend>
        <Num id="pol-idle" label="Warn after no input for" value={Math.round(v.idle_warning_seconds / 60)} onChange={(n) => setV((x) => ({ ...x, idle_warning_seconds: n * 60 }))} min={1} max={60} unit="min" />
        <Num id="pol-break" label="Start an auto-break after" value={Math.round(v.auto_break_seconds / 60)} onChange={(n) => setV((x) => ({ ...x, auto_break_seconds: n * 60 }))} min={2} max={120} unit="min" />
        <Toggle k="auto_resume" label="Resume work automatically on input" v={v} set={set} />
        <Toggle k="backdate_idle" label="Count the idle wait as break time" hint="Off: only time after the warning counts as a break." v={v} set={set} />
        <Toggle k="pause_on_lock" label="Pause when the screen locks" v={v} set={set} />
      </fieldset>
      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-bg/80 py-4 backdrop-blur">
        {dirty ? <span className="mr-auto text-xs text-muted">Unsaved changes</span> : null}
        <Button variant="secondary" disabled={!dirty || busy} onClick={() => setV(initial)}>
          Reset
        </Button>
        <Button disabled={!dirty} loading={busy} onClick={save}>
          Save changes
        </Button>
      </div>
    </div>
  );
}
