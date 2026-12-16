"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, Dialog, DialogContent, Field, Input, Textarea, toast, type SelectOption } from "@dreampulse/ui";
import { deleteDepartment, deleteTeam, saveDepartment, saveTeam } from "@/lib/actions/people";
import { QuickPerson } from "@/components/admin/employee-dialog";
import { CreatablePicker, CreatableSelect } from "@/components/admin/quick-create";
import type { ActionResult } from "@/lib/actions";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<ActionResult<T>>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        after?.();
        router.refresh();
      } else toast.error(res.error);
    });
  return { pending, run };
}

export function TeamEditor({ companyId, members, team }: { companyId: string; members: SelectOption[]; team?: { id: string; name: string; description: string; lead: string | null; members: string[] } }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(team?.name ?? "");
  const [description, setDescription] = useState(team?.description ?? "");
  const [lead, setLead] = useState(team?.lead ?? "");
  const [picked, setPicked] = useState<string[]>(team?.members ?? []);
  const { pending, run } = useRun();
  return (
    <>
      {team ? (
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Edit ${team.name}`}>
          <Pencil />
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus /> New team
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={team ? `Edit ${team.name}` : "New team"} className="max-w-xl">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => saveTeam({ company: companyId, id: team?.id, name, description, lead: lead || null, members: picked }), () => {
                setOpen(false);
                // The "New team" form starts empty next time.
                if (!team) {
                  setName("");
                  setDescription("");
                  setLead("");
                  setPicked([]);
                }
              });
            }}
          >
            <Field label="Name" htmlFor="team-name">
              <Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
            </Field>
            <Field label="Description" htmlFor="team-desc">
              <Textarea id="team-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={200} />
            </Field>
            <Field label="Lead" htmlFor="team-lead">
              <CreatableSelect id="team-lead" companyId={companyId} options={members} value={lead} onChange={setLead} none="No lead" create={QuickPerson} createLabel="New person" />
            </Field>
            <CreatablePicker label="Members" companyId={companyId} options={members} value={picked} onChange={setPicked} create={QuickPerson} createLabel="New person" />
            <div className="flex items-center justify-between gap-2 pt-2">
              {team ? (
                <Button type="button" variant="danger" onClick={() => setConfirmDelete(true)}>
                  <Trash2 /> Delete
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending}>
                  {team ? "Save" : "Create team"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {team ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete ${team.name}?`}
          description="Members stay in the company. Projects assigned to the team lose that assignment."
          confirmLabel="Delete team"
          loading={pending}
          onConfirm={() => run(() => deleteTeam({ company: companyId, id: team.id }), () => { setConfirmDelete(false); setOpen(false); })}
        />
      ) : null}
    </>
  );
}

export function NewDepartment({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { pending, run } = useRun();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New department
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="New department">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveDepartment({ company: companyId, name }), () => { setOpen(false); setName(""); }); }}>
            <Field label="Name" htmlFor="dept-name">
              <Input id="dept-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={pending}>Create</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DepartmentActions({ companyId, department }: { companyId: string; department: { id: string; name: string } }) {
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [name, setName] = useState(department.name);
  const { pending, run } = useRun();
  return (
    <div className="flex gap-1">
      <Button variant="ghost" size="icon-sm" onClick={() => setEdit(true)} aria-label={`Rename ${department.name}`}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={() => setDel(true)} aria-label={`Delete ${department.name}`}>
        <Trash2 />
      </Button>
      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent title="Rename department">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveDepartment({ company: companyId, id: department.id, name }), () => setEdit(false)); }}>
            <Field label="Name" htmlFor={`dn-${department.id}`}>
              <Input id={`dn-${department.id}`} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEdit(false)}>Cancel</Button>
              <Button type="submit" loading={pending}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={del} onOpenChange={setDel} title={`Delete ${department.name}?`} description="Members in it move to no department." confirmLabel="Delete" loading={pending} onConfirm={() => run(() => deleteDepartment({ company: companyId, id: department.id }), () => setDel(false))} />
    </div>
  );
}
