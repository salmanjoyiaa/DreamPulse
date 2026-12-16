"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { Button, ConfirmDialog, Dialog, DialogContent, Field, Input, toast, type SelectOption } from "@dreampulse/ui";
import { assignShift, deleteShift, saveShift } from "@/lib/actions/org";
import { NEW_SHIFT, ShiftFields, type ShiftValues } from "@/components/admin/shift-fields";
import { QuickPerson } from "@/components/admin/employee-dialog";
import { CreatablePicker } from "@/components/admin/quick-create";

type Shift = ShiftValues & { id: string };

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

export function ShiftEditor({ companyId, shift }: { companyId: string; shift?: Shift }) {
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [v, setV] = useState<ShiftValues>(shift ?? NEW_SHIFT);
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
            <ShiftFields value={v} onChange={setV} />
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
            <CreatablePicker label="People" companyId={companyId} options={options} value={picked} onChange={setPicked} create={QuickPerson} createLabel="New person" />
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
