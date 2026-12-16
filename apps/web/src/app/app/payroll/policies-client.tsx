"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, CalendarX2, Hourglass, Pencil, Plus, Scale, ShieldCheck, Trash2 } from "lucide-react";
import { Button, Chip, ConfirmDialog, Dialog, EmptyState, Field, FormDialogContent, Input, Panel, Select, Segmented, Switch, cn, toast } from "@dreampulse/ui";
import { deletePayPolicy, savePayPolicy, setPayPolicyActive } from "@/lib/actions/payroll";
import { POLICY_CHARGE, POLICY_KIND, chargesFor, describePolicy, salariedOnly, type PayPolicy, type PolicyCharge, type PolicyKind } from "@/lib/payroll";

const ICON = { late: AlarmClock, absence: CalendarX2, short_hours: Hourglass } as const;
type Result = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };
const errorOf = (r: { error: string; fieldErrors?: Record<string, string> }) => (r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error) ?? r.error;

type Draft = { id?: string; name: string; kind: PolicyKind; charge: PolicyCharge; amount: string; grace_minutes: string; free_times: string; every_times: string; max_amount: string; active: boolean };
const blank: Draft = { name: "", kind: "late", charge: "fixed", amount: "", grace_minutes: "15", free_times: "0", every_times: "1", max_amount: "", active: true };
const toDraft = (p: PayPolicy): Draft => ({
  id: p.id,
  name: p.name,
  kind: p.kind,
  charge: p.charge,
  amount: p.amount ? String(p.amount) : "",
  grace_minutes: String(p.grace_minutes),
  free_times: String(p.free_times),
  every_times: String(p.every_times),
  max_amount: p.max_amount ? String(p.max_amount) : "",
  active: p.active,
});

/** Common starting points. They only fill in the form; nothing is saved until the admin does. */
const TEMPLATES: { text: string; draft: Partial<Draft> & { name: string; kind: PolicyKind } }[] = [
  { text: "Every third late arrival takes off half a day’s pay.", draft: { name: "Three lates, half a day", kind: "late", charge: "day_percent", amount: "50", every_times: "3" } },
  { text: "A fixed amount each time someone is more than 15 minutes late.", draft: { name: "Late arrival fine", kind: "late", charge: "fixed" } },
  { text: "A missed day without approved leave is not paid.", draft: { name: "Absent without leave", kind: "absence", charge: "day_percent", amount: "100", grace_minutes: "0" } },
  { text: "Hours short of the timetable are taken off at the person’s own rate.", draft: { name: "Unpaid missing hours", kind: "short_hours", charge: "lost_time", grace_minutes: "30" } },
];

export function PoliciesPanel({ company, currency, policies }: { company: string; currency: string; policies: PayPolicy[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<PayPolicy | null>(null);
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
  const unused = TEMPLATES.filter((t) => !policies.some((p) => p.name === t.draft.name));

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
      <Panel
        title="Pay policies"
        subtitle="Applied from attendance to every new or recalculated pay run."
        action={
          <Button size="sm" onClick={() => setDraft(blank)}>
            <Plus /> Add policy
          </Button>
        }
      >
        {policies.length === 0 ? (
          <EmptyState icon={<Scale />} title="No pay policies yet" description="Without one, lateness and missed time are only shown on the pay run. Nothing is taken off." />
        ) : (
          <ul className="space-y-2.5">
            {policies.map((p) => {
              const Icon = ICON[p.kind];
              return (
                <li key={p.id} className="flex flex-wrap items-start gap-3.5 rounded-[14px] border border-border bg-white/[.02] p-4 transition-colors hover:border-border-strong">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", p.active ? "bg-primary/12 text-primary" : "bg-white/[.05] text-muted")}>
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 basis-[200px]">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
                      {p.name}
                      <Chip tone="neutral">{POLICY_KIND[p.kind].label}</Chip>
                      {salariedOnly(p) ? <Chip tone="neutral">Salaries only</Chip> : null}
                      {p.active ? null : <Chip tone="warning">Off</Chip>}
                    </p>
                    <p className="mt-1 text-[13px] text-muted">{describePolicy(p, currency)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Switch aria-label={`${p.name} is on`} checked={p.active} disabled={busy} onCheckedChange={(active) => run(() => setPayPolicyActive({ company, id: p.id, active }))} className="mr-1.5" />
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`} onClick={() => setDraft(toDraft(p))}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <div className="space-y-5">
        {unused.length ? (
          <Panel title="Start from a common rule" subtitle="You can change every detail before saving.">
            <ul className="space-y-2">
              {unused.map((t) => {
                const Icon = ICON[t.draft.kind];
                return (
                  <li key={t.draft.name}>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...blank, ...t.draft })}
                      className="group flex w-full items-start gap-3 rounded-xl border border-border px-3.5 py-3 text-left transition outline-none hover:-translate-y-px hover:border-primary/40 hover:bg-primary/[.05] focus-visible:ring-2 focus-visible:ring-primary/60"
                    >
                      <Icon className="mt-0.5 size-4 shrink-0 text-muted group-hover:text-primary" aria-hidden="true" />
                      <span>
                        <span className="block text-[13.5px] font-medium text-fg">{t.draft.name}</span>
                        <span className="mt-0.5 block text-xs text-muted">{t.text}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ) : null}
        <Panel title="Good to know" action={<ShieldCheck className="size-5 text-success" aria-hidden="true" />}>
          <ul className="space-y-2.5 text-[13px] text-muted">
            <li>Employees can read the active policies, and their payslip names each charge and its reason.</li>
            <li>Holidays, approved leave, days without a timetable and days before someone’s first clock-in are never charged.</li>
            <li>You can waive the charges for one person on any draft pay run.</li>
            <li>Many countries limit deductions from pay. Check your local labour law first.</li>
          </ul>
        </Panel>
      </div>

      {draft ? (
        <PolicyDialog
          key={draft.id ?? draft.name}
          initial={draft}
          currency={currency}
          busy={busy}
          onClose={() => setDraft(null)}
          onSave={(d) => run(() => savePayPolicy({ company, ...d, amount: d.amount || 0, max_amount: d.max_amount === "" ? null : d.max_amount }), () => setDraft(null))}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        tone="danger"
        loading={busy}
        title={`Delete “${removing?.name ?? ""}”?`}
        description="New and recalculated pay runs stop using it. Pay runs that are already calculated keep what they charged."
        confirmLabel="Delete policy"
        onConfirm={() => removing && run(() => deletePayPolicy({ id: removing.id }), () => setRemoving(null))}
      />
    </div>
  );
}

function PolicyDialog({ initial, currency, busy, onClose, onSave }: { initial: Draft; currency: string; busy: boolean; onClose: () => void; onSave: (d: Draft) => void }) {
  const [d, setD] = useState(initial);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const needsAmount = d.charge !== "lost_time";
  const counts = d.charge === "fixed" || d.charge === "day_percent";
  const amountOk = !needsAmount || Number(d.amount) > 0;
  const preview = {
    kind: d.kind,
    charge: d.charge,
    amount: Number(d.amount) || 0,
    grace_minutes: d.kind === "absence" ? 0 : Number(d.grace_minutes) || 0,
    free_times: Number(d.free_times) || 0,
    every_times: counts ? Number(d.every_times) || 1 : 1,
    max_amount: Number(d.max_amount) || null,
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <FormDialogContent
        title={initial.id ? "Edit policy" : "Add policy"}
        description={POLICY_KIND[d.kind].help}
        icon={<Scale />}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={busy} disabled={d.name.trim().length < 2 || !amountOk} onClick={() => onSave(d)}>
              Save policy
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Segmented
            aria-label="What the policy is about"
            value={d.kind}
            onValueChange={(v) => {
              const kind = v as PolicyKind;
              set({ kind, ...(chargesFor(kind).includes(d.charge) ? {} : { charge: "day_percent" as const }) });
            }}
            items={(Object.keys(POLICY_KIND) as PolicyKind[]).map((k) => ({ value: k, label: POLICY_KIND[k].label }))}
          />
          <Field label="Name" htmlFor="pol-name" hint="Shown on the payslip">
            <Input id="pol-name" value={d.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="Late arrival fine" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What is taken off" htmlFor="pol-charge">
              <Select id="pol-charge" value={d.charge} onValueChange={(c) => set({ charge: c as PolicyCharge })} options={chargesFor(d.kind).map((c) => ({ value: c, label: POLICY_CHARGE[c] }))} />
            </Field>
            {needsAmount ? (
              <Field label={d.charge === "day_percent" ? "Share of a day’s pay (%)" : d.charge === "per_minute" ? `Per minute (${currency})` : `Amount (${currency})`} htmlFor="pol-amount">
                <Input id="pol-amount" type="number" inputMode="decimal" min={0} max={d.charge === "day_percent" ? 300 : undefined} step="0.01" value={d.amount} onChange={(e) => set({ amount: e.target.value })} />
              </Field>
            ) : null}
            {d.kind !== "absence" ? (
              <Field label="Grace time (minutes)" htmlFor="pol-grace" hint="Up to this much is not counted">
                <Input id="pol-grace" type="number" min={0} max={480} value={d.grace_minutes} onChange={(e) => set({ grace_minutes: e.target.value })} />
              </Field>
            ) : null}
            {counts ? (
              <Field label="Charge every" htmlFor="pol-every" hint="1 = each time, 3 = every third time">
                <Input id="pol-every" type="number" min={1} max={31} value={d.every_times} onChange={(e) => set({ every_times: e.target.value })} />
              </Field>
            ) : null}
            <Field label="Free times per pay run" htmlFor="pol-free">
              <Input id="pol-free" type="number" min={0} max={31} value={d.free_times} onChange={(e) => set({ free_times: e.target.value })} />
            </Field>
            <Field label={`Most per pay run (${currency})`} htmlFor="pol-max" hint="Optional">
              <Input id="pol-max" type="number" min={0} step="0.01" value={d.max_amount} onChange={(e) => set({ max_amount: e.target.value })} placeholder="No limit" />
            </Field>
          </div>
          <div className="rounded-xl border border-primary/25 bg-primary/[.06] px-4 py-3 text-[13px]" aria-live="polite">
            <p className="text-fg">{amountOk ? describePolicy(preview, currency) : "Enter an amount to see the rule in words."}</p>
            {salariedOnly(d) ? <p className="mt-1 text-muted">Applies to weekly and monthly salaries. Hourly employees are already not paid for time they miss.</p> : null}
          </div>
        </div>
      </FormDialogContent>
    </Dialog>
  );
}
