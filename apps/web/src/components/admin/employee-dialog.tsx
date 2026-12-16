"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, LockKeyhole, Mail, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { Button, Dialog, Field, FormDialogContent, Input, Switch, cn, toast, type SelectOption } from "@dreampulse/ui";
import { checkUsername, createEmployee } from "@/lib/actions/people";
import { FormError } from "@/components/forms/form-error";
import { CopyField } from "./copy-field";
import { CreatablePicker, CreatableSelect, QuickDepartment, QuickProject, QuickShift, QuickTeam, type QuickCreateProps } from "./quick-create";

export type EmployeeOptions = { departments: SelectOption[]; shifts: SelectOption[]; teams: SelectOption[]; projects: SelectOption[] };
type Access = "temporary" | "password" | "invite";
type Role = "employee" | "admin";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-4 border-t border-border py-6 first:border-0 first:pt-0 last:pb-0 md:grid-cols-[150px_1fr]">
      <div>
        <h3 className="text-sm font-medium text-fg">{title}</h3>
        {hint ? <p className="mt-1 text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

type Choice<T> = { value: T; label: string; detail: string; icon: React.ReactNode };

function Choices<T extends string>({ name, label, value, onChange, items, columns }: { name: string; label: string; value: T; onChange: (v: T) => void; items: Choice<T>[]; columns: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-2.5", columns)}>
      {items.map((i) => (
        <label
          key={i.value}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-primary/50 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
            i.value === value ? "border-primary/50 bg-primary/[.08] [&_svg]:text-primary" : "border-border hover:border-border-strong [&_svg]:text-muted",
          )}
        >
          <input type="radio" name={name} value={i.value} checked={i.value === value} onChange={() => onChange(i.value)} className="sr-only" aria-label={i.label} />
          {i.icon}
          <span className="min-w-0">
            <span className="block text-[13.5px] font-medium text-fg">{i.label}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted">{i.detail}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * Creates a person. With `options` it also places them in a department, shift, teams and projects;
 * without, it is the short version opened from a "+ New person" entry in another form.
 */
export function EmployeeDialog({
  companyId,
  companySlug,
  seatsLeft,
  options,
  open,
  onOpenChange,
  onCreated,
}: {
  companyId: string;
  companySlug?: string;
  seatsLeft?: number;
  options?: EmployeeOptions;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (option: SelectOption) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ password: string | null; invited: boolean; signIn: string; email: string | null } | null>(null);
  const [access, setAccess] = useState<Access>("temporary");
  const [password, setPassword] = useState("");
  const [mustChange, setMustChange] = useState(true);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [touchedUser, setTouchedUser] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("employee");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState(options?.departments[0]?.value ?? "");
  const [shift, setShift] = useState(options?.shifts[0]?.value ?? "");
  const [teams, setTeams] = useState<string[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [available, setAvailable] = useState<boolean | null>(null);
  const checkSeq = useRef(0);

  const suggested = name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
  if (!touchedUser && username !== suggested) setUsername(suggested);
  const [checkedFor, setCheckedFor] = useState(username);
  if (checkedFor !== username) {
    setCheckedFor(username);
    setAvailable(null);
  }
  useEffect(() => {
    if (username.length < 3) return;
    const seq = ++checkSeq.current;
    const t = setTimeout(async () => {
      const res = await checkUsername({ company: companyId, username });
      if (seq === checkSeq.current) setAvailable(res.ok ? res.data : null);
    }, 300);
    return () => clearTimeout(t);
  }, [username, companyId]);

  const reset = () => {
    setResult(null);
    setName("");
    setUsername("");
    setTouchedUser(false);
    setEmail("");
    setPassword("");
    setAccess("temporary");
    setMustChange(true);
    setRole("employee");
    setTitle("");
    setTeams([]);
    setProjects([]);
    setError(null);
    setFields({});
  };
  const close = (o: boolean) => {
    onOpenChange(o);
    if (o) return;
    if (result) router.refresh();
    reset();
  };

  const tracked = role === "employee";

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await createEmployee({
        company: companyId,
        full_name: name,
        username,
        email,
        role,
        title: title || undefined,
        department: department || undefined,
        shift: tracked && shift ? shift : undefined,
        teams: tracked ? teams : [],
        projects: tracked ? projects : [],
        access,
        password: access === "password" ? password : undefined,
        must_change: mustChange,
      });
      if (res.ok) {
        setResult(res.data);
        toast.success(`${name} added`);
        onCreated?.({ value: res.data.userId, label: name.trim() });
      } else {
        setFields(res.fieldErrors ?? {});
        setError(res.fieldErrors ? null : res.error);
      }
    });

  if (result)
    return (
      <Dialog open={open} onOpenChange={close}>
        <FormDialogContent
          icon={<CheckCircle2 />}
          className="max-w-lg"
          title={result.invited ? "Invite sent" : "Employee created"}
          description={
            result.invited
              ? "They get an email to choose a password. The link works once and expires in 24 hours."
              : result.password
                ? "Share these details privately. The password is shown only once."
                : "Share the sign-in details privately."
          }
          footer={
            <>
              {onCreated ? null : (
                <Button variant="secondary" onClick={reset}>
                  <UserPlus /> Add another
                </Button>
              )}
              <Button onClick={() => close(false)}>Done</Button>
            </>
          }
        >
          <div className="space-y-5">
            <CopyField label="Sign in with" value={result.email ?? result.signIn} />
            {result.email ? <CopyField label="Or" value={result.signIn} /> : null}
            {result.password ? <CopyField label="Temporary password" value={result.password} /> : null}
            <p className="text-sm text-muted">
              {result.invited ? `The invite went to ${result.email}. ` : result.password ? "They choose their own password the first time they sign in. " : "They sign in with the password you set. "}
              {tracked ? "To start work, they install the desktop app from their dashboard and clock in there." : "They manage the company from this dashboard."}
            </p>
          </div>
        </FormDialogContent>
      </Dialog>
    );

  return (
    <Dialog open={open} onOpenChange={close}>
      <FormDialogContent
        icon={<UserPlus />}
        className={options ? "max-w-3xl" : "max-w-2xl"}
        title={options ? "New employee" : "New person"}
        description={seatsLeft === undefined ? "They can sign in as soon as you create them." : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left on your plan`}
        footer={
          <>
            <p className="mr-auto min-w-0 basis-full truncate text-[13px] text-muted sm:basis-auto">
              Signs in with <span className="font-mono text-fg">{email || (companySlug ? `${companySlug} / ${username || "username"}` : username || "username")}</span>
            </p>
            <Button type="button" variant="secondary" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" form="new-employee" loading={pending} disabled={available === false}>
              {access === "invite" ? "Send invite" : "Create employee"}
            </Button>
          </>
        }
      >
        <form
          id="new-employee"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation(); // this pop-up can sit on top of another form
            submit();
          }}
        >
          {error ? (
            <div className="mb-5">
              <FormError message={error} />
            </div>
          ) : null}
          <Section title="Person" hint="How they appear to colleagues, and how they sign in.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="ne-name" error={fields.full_name}>
                <Input id="ne-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus />
              </Field>
              <Field
                label="Username"
                htmlFor="ne-user"
                error={fields.username}
                trailing={available === null ? null : available ? <span className="text-xs text-success">Available</span> : <span className="text-xs text-danger">Taken</span>}
              >
                <Input
                  id="ne-user"
                  value={username}
                  onChange={(e) => {
                    setTouchedUser(true);
                    setUsername(e.target.value.toLowerCase());
                  }}
                  required
                  pattern="[a-z0-9][a-z0-9._\-]{1,38}[a-z0-9]"
                  className="font-mono"
                />
              </Field>
              <Field label="Work email" htmlFor="ne-email" error={fields.email} hint={access === "invite" ? "Required for an invite." : "Optional"}>
                <Input id="ne-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Job title" htmlFor="ne-title" hint="Optional">
                <Input id="ne-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Guest support" />
              </Field>
            </div>
          </Section>

          <Section title="Role">
            <Choices
              name="ne-role"
              label="Role"
              value={role}
              onChange={setRole}
              columns="sm:grid-cols-2"
              items={[
                { value: "employee", label: "Employee", detail: "Clocks in from the desktop app and sees their own dashboard.", icon: <UserRound /> },
                { value: "admin", label: "Admin", detail: "Manages people, time and requests. Does not clock in.", icon: <ShieldCheck /> },
              ]}
            />
          </Section>

          {options ? (
            <Section title="Work" hint={tracked ? "Not in the list? Add it from the + at the end." : undefined}>
              <div className={cn("grid gap-4", tracked && "sm:grid-cols-2")}>
                <Field label="Department" htmlFor="ne-dept">
                  <CreatableSelect id="ne-dept" companyId={companyId} options={options.departments} value={department} onChange={setDepartment} none="No department" create={QuickDepartment} createLabel="New department" />
                </Field>
                {tracked ? (
                  <Field label="Shift" htmlFor="ne-shift">
                    <CreatableSelect id="ne-shift" companyId={companyId} options={options.shifts} value={shift} onChange={setShift} none="No shift" create={QuickShift} createLabel="New shift" />
                  </Field>
                ) : null}
              </div>
              {tracked ? (
                <>
                  <CreatablePicker label="Teams" companyId={companyId} options={options.teams} value={teams} onChange={setTeams} create={QuickTeam} createLabel="New team" />
                  <CreatablePicker label="Projects" companyId={companyId} options={options.projects} value={projects} onChange={setProjects} create={QuickProject} createLabel="New project" />
                </>
              ) : null}
            </Section>
          ) : null}

          <Section title="Access" hint="How they get their first password.">
            <Choices
              name="ne-access"
              label="Access"
              value={access}
              onChange={setAccess}
              columns="sm:grid-cols-3"
              items={[
                { value: "temporary", label: "Temporary password", detail: "We create one for you to share.", icon: <KeyRound /> },
                { value: "password", label: "Set a password", detail: "You choose it now.", icon: <LockKeyhole /> },
                { value: "invite", label: "Email an invite", detail: "They choose it from a link.", icon: <Mail /> },
              ]}
            />
            {access === "password" ? (
              <div className="space-y-3">
                <Field label="Password" htmlFor="ne-password" error={fields.password} hint="At least 10 characters. Share it privately.">
                  <Input id="ne-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={10} maxLength={128} required />
                </Field>
                <label className="flex items-center justify-between gap-3 text-sm text-fg">
                  Ask them to change it at first sign-in
                  <Switch checked={mustChange} onCheckedChange={setMustChange} aria-label="Ask them to change it at first sign-in" />
                </label>
              </div>
            ) : null}
          </Section>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}

/** "+ New person" for dropdowns that list people. */
export function QuickPerson({ companyId, open, onOpenChange, onCreated }: QuickCreateProps) {
  return <EmployeeDialog companyId={companyId} open={open} onOpenChange={onOpenChange} onCreated={onCreated} />;
}
