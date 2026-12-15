"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Input, Switch, toast } from "@dreampulse/ui";
import { deleteHoliday, saveHoliday, saveLeaveType } from "@/lib/actions/org";

type LeaveType = { id: string; name: string; color: string; paid: boolean; annual_days: number; notice_days: number; carry_over_days: number; is_active: boolean; allow_emergency: boolean; max_days_per_request: number | null };

export function LeaveTypeEditor({ companyId, type }: { companyId: string; type?: LeaveType }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Omit<LeaveType, "id">>(type ?? { name: "", color: "#FA6436", paid: true, annual_days: 10, notice_days: 7, carry_over_days: 0, is_active: true, allow_emergency: true, max_days_per_request: null });
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));
  return (
    <>
      {type ? (
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Edit ${type.name}`}>
          <Pencil />
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus /> Leave type
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={type ? `Edit ${type.name}` : "New leave type"}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await saveLeaveType({ company: companyId, id: type?.id, ...v });
                if (res.ok) {
                  toast.success(res.message ?? "Saved");
                  setOpen(false);
                  router.refresh();
                } else toast.error(res.error);
              });
            }}
          >
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="Name" htmlFor="lt-name">
                <Input id="lt-name" value={v.name} onChange={(e) => set("name", e.target.value)} required minLength={2} maxLength={60} />
              </Field>
              <Field label="Colour" htmlFor="lt-color">
                <Input id="lt-color" type="color" value={v.color} onChange={(e) => set("color", e.target.value)} className="w-16 p-1" />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Days per year" htmlFor="lt-days">
                <Input id="lt-days" type="number" min={0} max={365} step={0.5} value={v.annual_days} onChange={(e) => set("annual_days", Number(e.target.value))} />
              </Field>
              <Field label="Notice (days)" htmlFor="lt-notice">
                <Input id="lt-notice" type="number" min={0} max={365} value={v.notice_days} onChange={(e) => set("notice_days", Number(e.target.value))} />
              </Field>
              <Field label="Carry over" htmlFor="lt-carry">
                <Input id="lt-carry" type="number" min={0} max={365} step={0.5} value={v.carry_over_days} onChange={(e) => set("carry_over_days", Number(e.target.value))} />
              </Field>
            </div>
            <Field label="Longest single request (days)" htmlFor="lt-max" hint="Leave empty for no limit. Longer requests need the emergency path.">
              <Input id="lt-max" type="number" min={0.5} max={365} step={0.5} value={v.max_days_per_request ?? ""} onChange={(e) => set("max_days_per_request", e.target.value ? Number(e.target.value) : null)} />
            </Field>
            <label className="flex items-center justify-between gap-4 text-sm text-fg">
              <span>
                Allow emergency requests
                <span className="block text-xs text-muted">Employees can ask outside the notice and balance rules if they give a reason.</span>
              </span>
              <Switch checked={v.allow_emergency} onCheckedChange={(c) => set("allow_emergency", c)} />
            </label>
            <label className="flex items-center justify-between text-sm text-fg">
              Paid leave <Switch checked={v.paid} onCheckedChange={(c) => set("paid", c)} />
            </label>
            <label className="flex items-center justify-between text-sm text-fg">
              Available to request <Switch checked={v.is_active} onCheckedChange={(c) => set("is_active", c)} />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function HolidayManager({ companyId, holidays }: { companyId: string; holidays: { id: string; name: string; on_date: string; label: string }[] }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        router.refresh();
      } else toast.error(res.error ?? "Failed");
    });
  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {holidays.map((h) => (
          <li key={h.id} className="flex items-center justify-between text-sm">
            <span className="text-fg">{h.name}</span>
            <span className="flex items-center gap-2 text-muted">
              {h.label}
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${h.name}`} onClick={() => run(() => deleteHoliday({ company: companyId, id: h.id }))}>
                <Trash2 />
              </Button>
            </span>
          </li>
        ))}
        {holidays.length === 0 ? <li className="text-sm text-muted">No holidays yet.</li> : null}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await saveHoliday({ company: companyId, name, on_date: date });
            if (r.ok) {
              setName("");
              setDate("");
            }
            return r;
          });
        }}
      >
        <Input aria-label="Holiday name" placeholder="Holiday" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} className="flex-1" />
        <Input aria-label="Holiday date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="w-40" />
        <Button type="submit" variant="secondary" loading={pending} aria-label="Add holiday">
          <Plus />
        </Button>
      </form>
    </div>
  );
}
