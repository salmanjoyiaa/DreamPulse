"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, Dialog, Field, FormDialogContent, Input, Segmented, Switch, toast, type SelectOption } from "@dreampulse/ui";
import { deleteProject, saveProject } from "@/lib/actions/org";
import { FormError } from "@/components/forms/form-error";
import { QuickPerson } from "@/components/admin/employee-dialog";
import { ColorPicker, CreatablePicker, CreatableSelect, QuickTeam } from "@/components/admin/quick-create";
import { PROJECT_COLORS, projectCode } from "@/lib/project-code";

type Project = {
  id: string; name: string; code: string; color: string; owner: string | null; team: string | null; budget_hours: number | null; due_on: string | null;
  billable: boolean; allow_unassigned: boolean; status: "active" | "paused" | "archived"; people: string[];
};

export function ProjectEditor({ companyId, members, teams, project }: { companyId: string; members: SelectOption[]; teams: SelectOption[]; project?: Project }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const blank: Omit<Project, "id"> = { name: "", code: "", color: PROJECT_COLORS[0]!, owner: null, team: null, budget_hours: null, due_on: null, billable: false, allow_unassigned: false, status: "active", people: [] };
  const [v, setV] = useState<Omit<Project, "id">>(project ?? blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [codeTouched, setCodeTouched] = useState(!!project);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));

  return (
    <>
      {project ? (
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Edit ${project.name}`}>
          <Pencil />
        </Button>
      ) : (
        <Button onClick={() => { setV(blank); setCodeTouched(false); setOpen(true); }}>
          <Plus /> New project
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <FormDialogContent
          icon={<FolderKanban />}
          title={project ? `Edit ${project.name}` : "New project"}
          description="People assigned here, directly or through the team, can pick it when they start work."
          footer={
            <>
              {project ? (
                <Button type="button" variant="ghost" className="mr-auto text-danger" onClick={() => setConfirmDelete(true)}>
                  <Trash2 /> Delete
                </Button>
              ) : null}
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="project-form" loading={pending}>
                {project ? "Save" : "Create project"}
              </Button>
            </>
          }
        >
          <form
            id="project-form"
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              start(async () => {
                const r = await saveProject({ company: companyId, id: project?.id, ...v });
                if (r.ok) {
                  toast.success(r.message ?? "Saved");
                  setOpen(false);
                  router.refresh();
                } else {
                  setErrors(r.fieldErrors ?? {});
                  setError(r.fieldErrors ? null : r.error);
                }
              });
            }}
          >
            <FormError message={error} />
            <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
              <Field label="Name" htmlFor="pj-name" error={errors.name}>
                <Input
                  id="pj-name"
                  value={v.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setV((x) => ({ ...x, name, code: codeTouched ? x.code : projectCode(name) }));
                  }}
                  required
                  minLength={2}
                  maxLength={80}
                  autoFocus
                />
              </Field>
              <Field label="Code" htmlFor="pj-code" error={errors.code}>
                <Input id="pj-code" value={v.code} onChange={(e) => { setCodeTouched(true); set("code", e.target.value.toUpperCase()); }} required pattern="[A-Za-z0-9]{2,8}" className="font-mono uppercase" />
              </Field>
            </div>
            <ColorPicker value={v.color} onChange={(c) => set("color", c)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Owner" htmlFor="pj-owner">
                <CreatableSelect id="pj-owner" companyId={companyId} options={members} value={v.owner ?? ""} onChange={(x) => set("owner", x || null)} none="No owner" create={QuickPerson} createLabel="New person" />
              </Field>
              <Field label="Team" htmlFor="pj-team" hint="Everyone in the team can log time here.">
                <CreatableSelect id="pj-team" companyId={companyId} options={teams} value={v.team ?? ""} onChange={(x) => set("team", x || null)} none="No team" create={QuickTeam} createLabel="New team" />
              </Field>
              <Field label="Monthly budget (hours)" htmlFor="pj-budget" error={errors.budget_hours}>
                <Input id="pj-budget" type="number" min={0} value={v.budget_hours ?? ""} onChange={(e) => set("budget_hours", e.target.value ? Number(e.target.value) : null)} />
              </Field>
              <Field label="Due" htmlFor="pj-due">
                <Input id="pj-due" type="date" value={v.due_on ?? ""} onChange={(e) => set("due_on", e.target.value || null)} />
              </Field>
            </div>
            <CreatablePicker label="People" companyId={companyId} options={members} value={v.people} onChange={(p) => set("people", p)} create={QuickPerson} createLabel="New person" />
            <div className="divide-y divide-border rounded-[12px] border border-border px-4">
              <label className="flex items-center justify-between py-3 text-sm text-fg">
                Billable <Switch checked={v.billable} onCheckedChange={(b) => set("billable", b)} />
              </label>
              <label className="flex items-center justify-between gap-4 py-3 text-sm text-fg">
                <span>
                  Open to everyone
                  <span className="block text-xs text-muted">Anyone in the company can pick it, without being assigned.</span>
                </span>
                <Switch checked={v.allow_unassigned} onCheckedChange={(b) => set("allow_unassigned", b)} />
              </label>
            </div>
            {project ? (
              <div>
                <p className="mb-2 text-sm font-medium text-fg">Status</p>
                <Segmented aria-label="Status" value={v.status} onValueChange={(s) => set("status", s as Project["status"])} items={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "archived", label: "Archived" }]} />
              </div>
            ) : null}
          </form>
        </FormDialogContent>
      </Dialog>
      {project ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete ${project.name}?`}
          description="Projects with logged time cannot be deleted, so reports keep their history. Archive those instead: they disappear from pickers but stay in reports."
          confirmLabel="Delete project"
          loading={pending}
          onConfirm={() =>
            start(async () => {
              const r = await deleteProject({ company: companyId, id: project.id });
              setConfirmDelete(false);
              if (r.ok) {
                toast.success(r.message ?? "Deleted");
                setOpen(false);
                router.refresh();
              } else toast.error(r.error);
            })
          }
        />
      ) : null}
    </>
  );
}
