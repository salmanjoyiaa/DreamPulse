"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, Field, Input, Select, toast, type SelectOption } from "@dreampulse/ui";
import { FormError } from "@/components/forms/form-error";
import { TagPicker } from "@/components/tag-picker";
import type { ActionResult } from "@/lib/actions";
import { saveProject, saveShift } from "@/lib/actions/org";
import { saveDepartment, saveTeam } from "@/lib/actions/people";
import { PROJECT_COLORS, projectCode } from "@/lib/project-code";
import { NEW_SHIFT, ShiftFields, type ShiftValues } from "./shift-fields";

/** A small pop-up that creates one item and hands it back, so a form can select it at once. */
export type QuickCreateProps = { companyId: string; open: boolean; onOpenChange: (open: boolean) => void; onCreated: (option: SelectOption) => void };
type QuickCreate = React.ComponentType<QuickCreateProps>;

function QuickForm({
  title,
  description,
  submit,
  open,
  onOpenChange,
  onCreated,
  save,
  label,
  onDone,
  children,
}: Omit<QuickCreateProps, "companyId"> & {
  title: string;
  description?: string;
  submit: string;
  save: () => Promise<ActionResult<{ id: string }>>;
  label: () => string;
  onDone: () => void;
  children: (errors: Record<string, string>) => React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setErrors({});
          setError(null);
        }
      }}
    >
      <DialogContent title={title} description={description}>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation(); // React bubbles submit through portals: leave the form behind this one alone.
            setError(null);
            start(async () => {
              const res = await save();
              if (!res.ok) {
                setErrors(res.fieldErrors ?? {});
                setError(res.fieldErrors ? null : res.error);
                return;
              }
              toast.success(res.message ?? "Saved");
              onCreated({ value: res.data.id, label: label() });
              onOpenChange(false);
              onDone();
              router.refresh();
            });
          }}
        >
          <FormError message={error} />
          {children(errors)}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function QuickDepartment({ companyId, ...p }: QuickCreateProps) {
  const [name, setName] = useState("");
  return (
    <QuickForm {...p} title="New department" submit="Create department" save={() => saveDepartment({ company: companyId, name })} label={() => name.trim()} onDone={() => setName("")}>
      {(errors) => (
        <Field label="Department name" htmlFor="qd-name" error={errors.name}>
          <Input id="qd-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} placeholder="Front desk" autoFocus />
        </Field>
      )}
    </QuickForm>
  );
}

const shiftLabel = (s: ShiftValues) => `${s.name.trim()} · ${s.starts_at}–${s.ends_at}`;

export function QuickShift({ companyId, ...p }: QuickCreateProps) {
  const [v, setV] = useState<ShiftValues>(NEW_SHIFT);
  return (
    <QuickForm {...p} title="New shift" description="Times are in the company time zone." submit="Create shift" save={() => saveShift({ company: companyId, ...v })} label={() => shiftLabel(v)} onDone={() => setV(NEW_SHIFT)}>
      {(errors) => (
        <>
          <ShiftFields value={v} onChange={setV} idPrefix="qs" />
          {Object.values(errors)[0] ? <p className="text-xs text-danger">{Object.values(errors)[0]}</p> : null}
        </>
      )}
    </QuickForm>
  );
}

export function QuickTeam({ companyId, ...p }: QuickCreateProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const clear = () => {
    setName("");
    setDescription("");
  };
  return (
    <QuickForm {...p} title="New team" submit="Create team" save={() => saveTeam({ company: companyId, name, description, lead: null, members: [] })} label={() => name.trim()} onDone={clear}>
      {(errors) => (
        <>
          <Field label="Team name" htmlFor="qt-name" error={errors.name}>
            <Input id="qt-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoFocus />
          </Field>
          <Field label="Description" htmlFor="qt-desc" hint="Optional">
            <Input id="qt-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
          </Field>
        </>
      )}
    </QuickForm>
  );
}

export function QuickProject({ companyId, ...p }: QuickCreateProps) {
  const [name, setName] = useState("");
  const [typedCode, setTypedCode] = useState<string | null>(null);
  const [color, setColor] = useState(PROJECT_COLORS[0]!);
  const code = typedCode ?? projectCode(name);
  const clear = () => {
    setName("");
    setTypedCode(null);
  };
  return (
    <QuickForm {...p} title="New project" description="Add a budget, owner and people later under Projects." submit="Create project" save={() => saveProject({ company: companyId, name, code, color })} label={() => name.trim()} onDone={clear}>
      {(errors) => (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Project name" htmlFor="qp-name" error={errors.name}>
              <Input id="qp-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoFocus />
            </Field>
            <Field label="Code" htmlFor="qp-code" error={errors.code}>
              <Input id="qp-code" value={code} onChange={(e) => setTypedCode(e.target.value.toUpperCase())} required pattern="[A-Za-z0-9]{2,8}" className="font-mono uppercase" />
            </Field>
          </div>
          <ColorPicker value={color} onChange={setColor} />
        </>
      )}
    </QuickForm>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-fg">Colour</legend>
      <div className="flex gap-2">
        {PROJECT_COLORS.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)} aria-label={`Colour ${c}`} aria-pressed={value === c} className="size-8 rounded-full border-2 transition-transform aria-pressed:scale-110" style={{ background: c, borderColor: value === c ? "var(--color-fg)" : "transparent" }} />
        ))}
      </div>
    </fieldset>
  );
}

/** Keeps items created in the pop-up in the list until the refreshed page brings them along. */
function useCreated(options: SelectOption[]) {
  const [added, setAdded] = useState<SelectOption[]>([]);
  const known = new Set(options.map((o) => o.value));
  return { all: [...options, ...added.filter((o) => !known.has(o.value))], add: (o: SelectOption) => setAdded((x) => [...x, o]) };
}

type CreatableProps = { companyId: string; options: SelectOption[]; create: QuickCreate; createLabel: string };

/** Dropdown whose last option creates a new entry. An empty string means "none". */
export function CreatableSelect({ companyId, options, create: Create, createLabel, none, value, onChange, id }: CreatableProps & { none: string; value: string; onChange: (v: string) => void; id: string }) {
  const [open, setOpen] = useState(false);
  const { all, add } = useCreated(options);
  return (
    <>
      <Select id={id} value={value || "none"} onValueChange={(x) => onChange(x === "none" ? "" : x)} options={[{ value: "none", label: none }, ...all]} create={{ label: createLabel, onSelect: () => setOpen(true) }} />
      <Create
        companyId={companyId}
        open={open}
        onOpenChange={setOpen}
        onCreated={(o) => {
          add(o);
          onChange(o.value);
        }}
      />
    </>
  );
}

/** Multi-select chips whose last chip creates a new entry. */
export function CreatablePicker({ companyId, options, create: Create, createLabel, label, value, onChange, selectAll }: CreatableProps & { label: string; value: string[]; onChange: (v: string[]) => void; selectAll?: boolean }) {
  const [open, setOpen] = useState(false);
  const { all, add } = useCreated(options);
  return (
    <>
      <TagPicker label={label} options={all} value={value} onChange={onChange} selectAll={selectAll} create={{ label: createLabel, onSelect: () => setOpen(true) }} />
      <Create
        companyId={companyId}
        open={open}
        onOpenChange={setOpen}
        onCreated={(o) => {
          add(o);
          onChange([...value, o.value]);
        }}
      />
    </>
  );
}
