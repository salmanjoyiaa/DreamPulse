"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ConfirmDialog, Input, Select, Switch, toast } from "@dreampulse/ui";
import { savePolicyDraft, submitPolicy, withdrawPolicy, type PolicySettings } from "@/lib/actions/policy";

type BoolKey = { [K in keyof PolicySettings]: PolicySettings[K] extends boolean ? K : never }[keyof PolicySettings];

function Toggle({ k, label, hint, v, set, disabled }: { k: BoolKey; label: string; hint?: string; v: PolicySettings; set: (k: BoolKey, b: boolean) => void; disabled?: boolean }) {
  const id = `pol-${k}`;
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm text-fg">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
      </label>
      <Switch id={id} checked={v[k]} onCheckedChange={(b) => set(k, b)} disabled={disabled} />
    </div>
  );
}

function Num({ id, label, value, onChange, min, max, unit, disabled }: { id: string; label: string; value: number; onChange: (n: number) => void; min: number; max: number; unit: string; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="text-sm text-fg">
        {label}
      </label>
      <span className="flex items-center gap-2">
        <Input id={id} type="number" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-9 w-20 text-right tabular" disabled={disabled} />
        <span className="w-10 text-xs text-muted">{unit}</span>
      </span>
    </div>
  );
}

export function PolicyEditor({ companyId, draftId, pending, initial }: { companyId: string; draftId: string | null; pending: boolean; initial: PolicySettings }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const set = (k: BoolKey, b: boolean) => setV((x) => ({ ...x, [k]: b }));
  const off = pending;

  const save = () =>
    new Promise<string | null>((resolve) =>
      start(async () => {
        const r = await savePolicyDraft({ company: companyId, settings: v });
        if (r.ok) {
          toast.success(r.message ?? "Saved");
          router.refresh();
          resolve(r.data.id);
        } else {
          toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error);
          resolve(null);
        }
      }),
    );

  return (
    <div>
      <fieldset disabled={off} className="divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Idle and breaks</legend>
        <Num id="pol-idle" label="Warn after no input for" value={Math.round(v.idle_warning_seconds / 60)} onChange={(n) => setV((x) => ({ ...x, idle_warning_seconds: n * 60 }))} min={1} max={60} unit="min" disabled={off} />
        <Num id="pol-break" label="Start an auto-break after" value={Math.round(v.auto_break_seconds / 60)} onChange={(n) => setV((x) => ({ ...x, auto_break_seconds: n * 60 }))} min={2} max={120} unit="min" disabled={off} />
        <Toggle k="auto_resume" label="Resume work automatically on input" v={v} set={set} disabled={off} />
        <Toggle k="backdate_idle" label="Count the idle wait as break time" hint="Off: only time after the warning counts as a break." v={v} set={set} disabled={off} />
        <Toggle k="pause_on_lock" label="Pause when the screen locks" v={v} set={set} disabled={off} />
      </fieldset>
      <fieldset disabled={off} className="mt-6 divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Screenshots</legend>
        <Toggle k="screenshots_enabled" label="Take screenshots" hint="Employees see each capture and can ask for one to be deleted." v={v} set={set} disabled={off} />
        {v.screenshots_enabled ? (
          <>
            <div className="flex items-center justify-between gap-4 py-3">
              <label htmlFor="pol-int" className="text-sm text-fg">
                One capture every
              </label>
              <div className="w-32">
                <Select id="pol-int" value={String(v.capture_interval_minutes)} onValueChange={(n) => setV((x) => ({ ...x, capture_interval_minutes: Number(n) }))} options={[5, 10, 15].map((n) => ({ value: String(n), label: `${n} min` }))} disabled={off} />
              </div>
            </div>
            <Num id="pol-ret" label="Delete captures after" value={v.retention_days} onChange={(n) => setV((x) => ({ ...x, retention_days: n }))} min={1} max={7} unit="days" disabled={off} />
            <Toggle k="blur_by_default" label="Blur captures for admins" hint="Viewing one asks for a reason." v={v} set={set} disabled={off} />
            <div className="flex items-center justify-between py-3 text-sm">
              <span className="text-fg">Skip private and incognito windows</span>
              <span className="text-xs text-success">Always on</span>
            </div>
          </>
        ) : null}
      </fieldset>
      <fieldset disabled={off} className="mt-6 divide-y divide-border">
        <legend className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Activity</legend>
        <Toggle k="track_apps" label="Record app names" hint="Name and time only. Never keystrokes, window contents or clipboard." v={v} set={set} disabled={off} />
        <Toggle k="track_websites" label="Record website domains" hint="Domain only (example.com), never full addresses or page titles." v={v} set={set} disabled={off} />
        <Toggle k="work_window_only" label="Only while clocked in" v={v} set={set} disabled={off} />
        <Toggle k="require_acknowledgement" label="Ask everyone to read and accept new versions" v={v} set={set} disabled={off} />
      </fieldset>
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border pt-5">
        {pending && draftId ? (
          <Button
            variant="secondary"
            loading={busy}
            onClick={() =>
              start(async () => {
                const r = await withdrawPolicy({ id: draftId });
                if (r.ok) {
                  toast.success(r.message ?? "Withdrawn");
                  router.refresh();
                } else toast.error(r.error);
              })
            }
          >
            Withdraw
          </Button>
        ) : (
          <>
            <Button variant="secondary" disabled={!dirty} loading={busy} onClick={() => void save()}>
              Save draft
            </Button>
            <Button disabled={!dirty && !draftId} onClick={() => setConfirm(true)}>
              Send for approval
            </Button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Send this version for approval?"
        description="DreamPulse reviews capture changes, usually within one working day. Once approved, employees see the new version and are asked to acknowledge it."
        confirmLabel="Send for approval"
        tone="primary"
        loading={busy}
        onConfirm={async () => {
          const id = dirty || !draftId ? await save() : draftId;
          if (!id) return setConfirm(false);
          start(async () => {
            const r = await submitPolicy({ id });
            setConfirm(false);
            if (r.ok) {
              toast.success(r.message ?? "Sent");
              router.refresh();
            } else toast.error(r.error);
          });
        }}
      />
    </div>
  );
}
