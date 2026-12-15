"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { Button, ConfirmDialog, Dialog, DialogContent, Field, Input, cn, toast, type SelectOption } from "@dreampulse/ui";
import { assignShift, deleteShift, saveShift } from "@/lib/actions/org";
import { TagPicker } from "@/components/tag-picker";

type Shift = { id: string; name: string; starts_at: string; ends_at: string; break_minutes: number; weekdays: number[] };
const DAYS: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> }>, after?: () => void) =>
      start(async () => {
        const r = await fn();
        if (r.ok) {
          toast.success(r.message ?? "Saved");
          after?.();
          router.refresh();
        } else toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0]! : r.error);
      }),
  };
}

const NEW_SHIFT: Omit<Shift, "id"> = { name: "", starts_at: "09:00", ends_at: "17:30", break_minutes: 30, weekdays: [1, 2, 3, 4, 5] };

export function ShiftEditor({ companyId, shift }: { companyId: string; shift?: Shift }) {
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [v, setV] = useState<Omit<Shift, "id">>(shift ?? NEW_SHIFT);
  const { pending, run } = useRun();
  return (
    <>
      {shift ? (
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Edit ${shift.name}`}>
          <Pencil />
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus /> New shift
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={shift ? `Edit ${shift.name}` : "New shift"} description="Times are in the company time zone. A shift may end after midnight.">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveShift({ company: companyId, id: shift?.id, ...v }), () => { setOpen(false); if (!shift) setV(NEW_SHIFT); }); }}>
            <Field label="Name" htmlFor="sh-name">
              <Input id="sh-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required minLength={2} maxLength={60} placeholder="Day" />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Starts" htmlFor="sh-start">
                <Input id="sh-start" type="time" value={v.starts_at} onChange={(e) => setV({ ...v, starts_at: e.target.value })} required />
              </Field>
              <Field label="Ends" htmlFor="sh-end">
                <Input id="sh-end" type="time" value={v.ends_at} onChange={(e) => setV({ ...v, ends_at: e.target.value })} required />
              </Field>
              <Field label="Break (min)" htmlFor="sh-break">
                <Input id="sh-break" type="number" min={0} max={240} value={v.break_minutes} onChange={(e) => setV({ ...v, break_minutes: Number(e.target.value) })} />
              </Field>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-fg">Days</legend>
              <div className="flex gap-1.5">
                {DAYS.map(([d, label]) => {
                  const on = v.weekdays.includes(d);
                  return (
                    <button key={d} type="button" aria-pressed={on} onClick={() => setV({ ...v, weekdays: on ? v.weekdays.filter((x) => x !== d) : [...v.weekdays, d] })} className={cn("h-9 flex-1 rounded-lg border text-xs transition-colors", on ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex items-center justify-between pt-2">
              {shift ? (
                <Button type="button" variant="danger" onClick={() => setDel(true)}>
                  <Trash2 /> Delete
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" loading={pending}>Save</Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {shift ? (
        <ConfirmDialog open={del} onOpenChange={setDel} title={`Delete ${shift.name}?`} description="Only shifts with nobody on them can be deleted. Past attendance keeps its goals." confirmLabel="Delete shift" loading={pending} onConfirm={() => run(() => deleteShift({ company: companyId, id: shift.id }), () => { setDel(false); setOpen(false); })} />
      ) : null}
    </>
  );
}

export function AssignShift({ companyId, shiftId, shiftName, members, current }: { companyId: string; shiftId: string; shiftName: string; members: SelectOption[]; current: string[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const { pending, run } = useRun();
  const options = members.filter((m) => !current.includes(m.value));
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <UserPlus /> Assign
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Assign people to ${shiftName}`} description="Their current shift on the same days ends the day before." className="max-w-xl">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => assignShift({ company: companyId, shift: shiftId, users: picked, from: from || undefined }), () => { setOpen(false); setPicked([]); }); }}>
            <TagPicker label="People" options={options} value={picked} onChange={setPicked} empty="Everyone is already on this shift." />
            <Field label="Starting" htmlFor={`from-${shiftId}`} hint="Leave empty to start today.">
              <Input id={`from-${shiftId}`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-48" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={pending} disabled={!picked.length}>Assign {picked.length || ""}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
