"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeDollarSign, CheckCircle2, Download, MoreHorizontal, Pencil, Plus, RefreshCw, RotateCcw, Trash2, Wallet } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FormDialogContent,
  Input,
  Select,
  Segmented,
  Switch,
  Textarea,
  toast,
} from "@dreampulse/ui";
import { createPayRun, deletePayRun, recalculatePayRun, savePayrollSettings, setPayRate, setPayRunStatus, updatePayLine } from "@/lib/actions/payroll";
import { FREQUENCY_LABEL, PAY_TYPE, currencyOptions, fineReason, money, type FineDetail, type PayFrequency, type PayType } from "@/lib/payroll";

const errorOf = (r: { error: string; fieldErrors?: Record<string, string> }) => (r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error) ?? r.error;

// ------------------------------------------------------------------ new pay run
export function NewPayRunButton({ company, suggested, ready }: { company: string; suggested: { start: string; end: string }; ready: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(suggested.start);
  const [end, setEnd] = useState(suggested.end);
  const [note, setNote] = useState("");
  const [busy, go] = useTransition();
  const submit = () =>
    go(async () => {
      const r = await createPayRun({ company, start, end, note });
      if (r.ok) {
        toast.success(r.message ?? "Calculated");
        setOpen(false);
        router.push(`/app/payroll/${r.data.id}`);
      } else toast.error(errorOf(r));
    });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New pay run
      </Button>
      <FormDialogContent
        title="New pay run"
        description="Pay is calculated from tracked time, overtime and approved leave. You can review every line before approving."
        icon={<Wallet />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={submit}>
              Calculate pay
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From" htmlFor="run-start">
            <Input id="run-start" type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="To" htmlFor="run-end">
            <Input id="run-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="run-note" hint="Optional" className="sm:col-span-2">
            <Input id="run-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="December payroll" />
          </Field>
        </div>
        {!ready ? <p className="mt-4 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-fg">Nobody has a pay rate yet. Set pay rates first, or this run will be empty.</p> : null}
      </FormDialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ pay rate
export function RateEditor({
  company,
  user,
  name,
  currency,
  current,
  today,
}: {
  company: string;
  user: string;
  name: string;
  currency: string;
  current: { pay_type: PayType; amount: number } | null;
  today: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<PayType>(current?.pay_type ?? "hourly");
  const [amount, setAmount] = useState(current ? String(current.amount) : "");
  const [from, setFrom] = useState(today);
  const [busy, go] = useTransition();
  const submit = () =>
    go(async () => {
      const r = await setPayRate({ company, user, pay_type: type, amount, effective_from: from });
      if (r.ok) {
        toast.success(r.message ?? "Saved");
        setOpen(false);
        router.refresh();
      } else toast.error(errorOf(r));
    });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant={current ? "ghost" : "secondary"} size="sm" onClick={() => setOpen(true)}>
        {current ? <Pencil /> : <Plus />} {current ? "Change" : "Set rate"}
      </Button>
      <FormDialogContent
        title={`Pay rate · ${name}`}
        description="A new rate applies from the date you choose. Earlier pay runs keep the rate they were calculated with."
        icon={<BadgeDollarSign />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={submit} disabled={amount === ""}>
              Save rate
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Segmented
            aria-label="Pay type"
            value={type}
            onValueChange={(v) => setType(v as PayType)}
            items={[
              { value: "hourly", label: "Hourly" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
          <p className="text-xs text-muted">{PAY_TYPE[type].help}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`Per ${PAY_TYPE[type].per} (${currency})`} htmlFor="rate-amount">
              <Input id="rate-amount" type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            </Field>
            <Field label="Applies from" htmlFor="rate-from">
              <Input id="rate-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
          </div>
        </div>
      </FormDialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ currency
export function CurrencyPicker({ company, currency }: { company: string; currency: string }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor="cur-quick" className="text-[13px] whitespace-nowrap text-muted">
        Paid in
      </label>
      <div className="w-[230px]">
        <Select
          id="cur-quick"
          value={currency}
          disabled={busy}
          options={currencyOptions(currency)}
          onValueChange={(c) =>
            go(async () => {
              const r = await savePayrollSettings({ company, currency: c });
              if (r.ok) {
                toast.success(`Pay is now in ${c}. Amounts are not converted.`);
                router.refresh();
              } else toast.error(errorOf(r));
            })
          }
        />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ settings
export function PayrollSettingsForm({
  company,
  initial,
}: {
  company: string;
  initial: { currency: string; pay_frequency: PayFrequency; overtime_weekly_hours: number; overtime_multiplier: number; leave_hours_per_day: number };
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, go] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Currency" htmlFor="pay-cur" hint="Amounts are not converted">
          <Select id="pay-cur" value={v.currency} onValueChange={(c) => setV((x) => ({ ...x, currency: c }))} options={currencyOptions(v.currency)} />
        </Field>
        <Field label="Pay period" htmlFor="pay-freq">
          <Select id="pay-freq" value={v.pay_frequency} onValueChange={(f) => setV((x) => ({ ...x, pay_frequency: f as PayFrequency }))} options={Object.entries(FREQUENCY_LABEL).map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label="Overtime after (hours a week)" htmlFor="pay-ot" hint="0 turns overtime off">
          <Input id="pay-ot" type="number" min={0} max={168} step="0.5" value={v.overtime_weekly_hours} onChange={(e) => setV((x) => ({ ...x, overtime_weekly_hours: Number(e.target.value) }))} />
        </Field>
        <Field label="Overtime rate" htmlFor="pay-mult" hint={`${v.overtime_multiplier}x the hourly rate`}>
          <Input id="pay-mult" type="number" min={1} max={3} step="0.05" value={v.overtime_multiplier} onChange={(e) => setV((x) => ({ ...x, overtime_multiplier: Number(e.target.value) }))} />
        </Field>
        <Field label="One working day (hours)" htmlFor="pay-leave" hint="For paid leave and pay policies">
          <Input id="pay-leave" type="number" min={1} max={24} step="0.5" value={v.leave_hours_per_day} onChange={(e) => setV((x) => ({ ...x, leave_hours_per_day: Number(e.target.value) }))} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" disabled={!dirty || busy} onClick={() => setV(initial)}>
          Reset
        </Button>
        <Button
          disabled={!dirty}
          loading={busy}
          onClick={() =>
            go(async () => {
              const r = await savePayrollSettings({ company, ...v });
              if (r.ok) {
                toast.success(r.message ?? "Saved");
                router.refresh();
              } else toast.error(errorOf(r));
            })
          }
        >
          Save settings
        </Button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ run actions
export function RunActions({ id, status, employees, total, currency }: { id: string; status: "draft" | "approved" | "paid"; employees: number; total: number; currency: string }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  const [confirm, setConfirm] = useState<null | "approved" | "paid" | "delete">(null);
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, after?: () => void) =>
    go(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Done");
        setConfirm(null);
        if (after) after();
        else router.refresh();
      } else toast.error(r.error ?? "Something went wrong");
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="secondary">
        <a href={`/app/payroll/${id}/export`} download>
          <Download /> Export CSV
        </a>
      </Button>
      {status === "draft" ? (
        <>
          <Button variant="secondary" loading={busy && confirm === null} onClick={() => run(() => recalculatePayRun({ id }))}>
            <RefreshCw /> Recalculate
          </Button>
          <Button onClick={() => setConfirm("approved")} disabled={employees === 0}>
            <CheckCircle2 /> Approve
          </Button>
        </>
      ) : status === "approved" ? (
        <Button onClick={() => setConfirm("paid")}>
          <CheckCircle2 /> Mark as paid
        </Button>
      ) : null}
      {status !== "paid" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="More actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {status === "approved" ? (
              <DropdownMenuItem onSelect={() => run(() => setPayRunStatus({ id, status: "draft" }))}>
                <RotateCcw /> Reopen as draft
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem tone="danger" onSelect={() => setConfirm("delete")}>
                <Trash2 /> Delete draft
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        tone={confirm === "delete" ? "danger" : "primary"}
        loading={busy}
        title={confirm === "approved" ? "Approve this pay run?" : confirm === "paid" ? "Mark this pay run as paid?" : "Delete this draft?"}
        description={
          confirm === "approved"
            ? `${employees} payslip${employees === 1 ? "" : "s"} totalling ${money(total, currency)} become visible to employees. You can reopen it until it is marked paid.`
            : confirm === "paid"
              ? `Record that ${money(total, currency)} has been paid. DreamPulse does not send money; this only records it. Paid runs cannot be changed.`
              : "The draft and its pay lines are removed. Time and leave are not affected."
        }
        confirmLabel={confirm === "approved" ? "Approve" : confirm === "paid" ? "Mark as paid" : "Delete draft"}
        onConfirm={() => {
          if (confirm === "delete") run(() => deletePayRun({ id }), () => router.push("/app/payroll"));
          else if (confirm) run(() => setPayRunStatus({ id, status: confirm }));
        }}
      />
    </div>
  );
}

// ------------------------------------------------------------------ one line
export function LineEditor({ line, name, currency }: { line: { id: string; bonus: number; deductions: number; note: string | null; fines_waived: boolean; fine_details: FineDetail[] }; name: string; currency: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bonus, setBonus] = useState(String(line.bonus));
  const [deductions, setDeductions] = useState(String(line.deductions));
  const [note, setNote] = useState(line.note ?? "");
  const [waive, setWaive] = useState(line.fines_waived);
  const [busy, go] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="icon-sm" aria-label={`Adjust pay for ${name}`} onClick={() => setOpen(true)}>
        <Pencil />
      </Button>
      <FormDialogContent
        title={`Adjust · ${name}`}
        description="Bonuses add to gross pay. Deductions (tax, advances, loans) come off net pay."
        icon={<BadgeDollarSign />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() =>
                go(async () => {
                  const r = await updatePayLine({ id: line.id, bonus, deductions, note, ...(line.fine_details.length ? { waive_fines: waive } : {}) });
                  if (r.ok) {
                    toast.success(r.message ?? "Saved");
                    setOpen(false);
                    router.refresh();
                  } else toast.error(errorOf(r));
                })
              }
            >
              Save
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Bonus (${currency})`} htmlFor={`b-${line.id}`}>
            <Input id={`b-${line.id}`} type="number" min={0} step="0.01" value={bonus} onChange={(e) => setBonus(e.target.value)} />
          </Field>
          <Field label={`Deductions (${currency})`} htmlFor={`d-${line.id}`}>
            <Input id={`d-${line.id}`} type="number" min={0} step="0.01" value={deductions} onChange={(e) => setDeductions(e.target.value)} />
          </Field>
          <Field label="Note on the payslip" htmlFor={`n-${line.id}`} hint="Optional" className="sm:col-span-2">
            <Textarea id={`n-${line.id}`} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Weekend cover bonus" />
          </Field>
        </div>
        {line.fine_details.length ? (
          <section className="mt-5 rounded-[14px] border border-border bg-white/[.02] p-4" aria-label="Policy charges">
            <ul className="space-y-2 text-[13px]">
              {line.fine_details.map((f) => (
                <li key={f.policy} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="text-fg">{f.name}</span> <span className="text-muted">· {fineReason(f)}</span>
                  </span>
                  <span className={waive ? "text-muted line-through tabular" : "text-danger tabular"}>−{money(f.amount, currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-4 border-t border-border pt-3">
              <span className="text-[13px] text-fg">Waive these charges</span>
              <Switch aria-label="Waive these charges" checked={waive} onCheckedChange={setWaive} />
            </div>
          </section>
        ) : null}
      </FormDialogContent>
    </Dialog>
  );
}
