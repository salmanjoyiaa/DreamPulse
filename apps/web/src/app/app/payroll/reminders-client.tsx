"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, Dialog, EmptyState, Field, FormDialogContent, Input, Panel, Select, Segmented, Switch, cn, toast } from "@dreampulse/ui";
import { deletePayReminder, savePayReminder, savePayrollSettings } from "@/lib/actions/payroll";
import { WEEKDAYS, cadenceLabel, type ReminderRow } from "@/lib/payroll";

type Result = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };
const errorOf = (r: { error: string; fieldErrors?: Record<string, string> }) => (r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error) ?? r.error;
type Draft = { id?: string; title: string; cadence: "weekly" | "monthly"; day: number; active: boolean };
const dayOf = (r: ReminderRow) => (r.cadence === "weekly" ? (r.weekday ?? 1) : (r.month_day ?? 1));

export function RemindersPanel({ company, reminders, auto }: { company: string; reminders: ReminderRow[]; auto: { remind_admin: boolean; remind_days_before: number } }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<ReminderRow | null>(null);
  const [busy, go] = useTransition();
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    go(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Saved");
        after?.();
        router.refresh();
      } else toast.error(errorOf(r));
    });
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
      <Panel
        title="Your reminders"
        subtitle="They stay on your dashboard and in the bell until you mark them done."
        action={
          <Button size="sm" onClick={() => setDraft({ title: "", cadence: "monthly", day: 25, active: true })}>
            <Plus /> Add reminder
          </Button>
        }
      >
        {reminders.length === 0 ? (
          <EmptyState icon={<BellRing />} title="No reminders yet" description="For example: check overtime every Friday, or pay tax on the 10th of every month." />
        ) : (
          <ul className="divide-y divide-border">
            {reminders.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", r.active ? "bg-primary/12 text-primary" : "bg-white/[.05] text-muted")}>
                  <BellRing className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{r.title}</p>
                  <p className="text-xs text-muted">
                    {cadenceLabel(r)}
                    {r.active ? "" : " · off"}
                  </p>
                </div>
                <Switch
                  aria-label={`${r.title} is on`}
                  checked={r.active}
                  disabled={busy}
                  onCheckedChange={(active) => run(() => savePayReminder({ company, id: r.id, title: r.title, cadence: r.cadence, day: dayOf(r), active }))}
                />
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.title}`} onClick={() => setDraft({ id: r.id, title: r.title, cadence: r.cadence, day: dayOf(r), active: r.active })}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.title}`} onClick={() => setRemoving(r)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Pay run reminders" subtitle="They follow your pay period.">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-fg">Remind me about pay runs</p>
            <p className="mt-0.5 text-xs text-muted">When a pay run is due, waiting for approval, or approved but not paid.</p>
          </div>
          <Switch aria-label="Remind me about pay runs" checked={auto.remind_admin} disabled={busy} onCheckedChange={(remind_admin) => run(() => savePayrollSettings({ company, remind_admin }))} />
        </div>
        <Field label="Tell me ahead of time" htmlFor="rem-before" className="mt-5">
          <Select
            id="rem-before"
            value={String(auto.remind_days_before)}
            disabled={busy}
            onValueChange={(d) => run(() => savePayrollSettings({ company, remind_days_before: Number(d) }))}
            options={[...new Set([0, 1, 2, 3, 5, 7, 14, auto.remind_days_before])].sort((a, b) => a - b).map((d) => ({ value: String(d), label: d === 0 ? "On the day" : `${d} day${d === 1 ? "" : "s"} before` }))}
          />
        </Field>
      </Panel>

      {draft ? <ReminderDialog key={draft.id ?? "new"} initial={draft} busy={busy} onClose={() => setDraft(null)} onSave={(d) => run(() => savePayReminder({ company, ...d }), () => setDraft(null))} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        tone="danger"
        loading={busy}
        title={`Delete “${removing?.title ?? ""}”?`}
        description="You will no longer be reminded about this."
        confirmLabel="Delete reminder"
        onConfirm={() => removing && run(() => deletePayReminder({ id: removing.id }), () => setRemoving(null))}
      />
    </div>
  );
}

function ReminderDialog({ initial, busy, onClose, onSave }: { initial: Draft; busy: boolean; onClose: () => void; onSave: (d: Draft) => void }) {
  const [d, setD] = useState(initial);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <FormDialogContent
        title={initial.id ? "Edit reminder" : "Add reminder"}
        description="It appears on the day you choose and stays until you mark it done."
        icon={<BellRing />}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={busy} disabled={d.title.trim().length < 2} onClick={() => onSave(d)}>
              Save reminder
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Remind me to" htmlFor="rem-title">
            <Input id="rem-title" value={d.title} maxLength={120} onChange={(e) => setD((x) => ({ ...x, title: e.target.value }))} placeholder="Check overtime before payday" autoFocus />
          </Field>
          <Segmented
            aria-label="How often"
            value={d.cadence}
            onValueChange={(c) => setD((x) => ({ ...x, cadence: c as Draft["cadence"], day: c === "weekly" ? 5 : 25 }))}
            items={[
              { value: "weekly", label: "Every week" },
              { value: "monthly", label: "Every month" },
            ]}
          />
          <Field label="On" htmlFor="rem-day">
            <Select
              id="rem-day"
              value={String(d.day)}
              onValueChange={(v) => setD((x) => ({ ...x, day: Number(v) }))}
              options={
                d.cadence === "weekly"
                  ? WEEKDAYS.map((w, i) => ({ value: String(i + 1), label: w }))
                  : Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: i === 30 ? "Last day of the month" : `Day ${i + 1}` }))
              }
            />
          </Field>
        </div>
      </FormDialogContent>
    </Dialog>
  );
}
