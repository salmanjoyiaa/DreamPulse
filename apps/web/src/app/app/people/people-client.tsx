"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, KeyRound, MoreHorizontal, Pencil, Plus, Search, Trash2, UserMinus, UserPlus } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  Input,
  Segmented,
  Select,
  SheetContent,
  Switch,
  toast,
  type SelectOption,
} from "@dreampulse/ui";
import { checkUsername, createEmployee, deleteMember, resetMemberPassword, updateMember } from "@/lib/actions/people";
import { FormError } from "@/components/forms/form-error";
import { TagPicker } from "@/components/tag-picker";

export function PeopleSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q) next.set("q", q);
      else next.delete("q");
      if (next.toString() !== params.toString()) router.replace(`${pathname}?${next.toString()}`);
    }, 250);
    return () => clearTimeout(t);
  }, [q, params, pathname, router]);
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" aria-label="Search people" className="h-10 w-56 pl-9" />
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted">{label}</p>
      <div className="flex items-center gap-2 rounded-[10px] border border-border bg-surface-2 px-3.5 py-2.5">
        <code className="flex-1 font-mono text-sm break-all text-fg">{value}</code>
        <Button
          type="button"
          size="xs"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          aria-label={`Copy ${label.toLowerCase()}`}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}

type Options = { departments: SelectOption[]; shifts: SelectOption[]; teams: SelectOption[]; projects: SelectOption[] };

export function NewEmployee({ companyId, companySlug, seatsLeft, defaultOpen, options }: { companyId: string; companySlug: string; seatsLeft: number; defaultOpen?: boolean; options: Options }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!defaultOpen && seatsLeft > 0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ password: string | null; invited: boolean; signIn: string; email: string | null } | null>(null);
  const [access, setAccess] = useState<"temporary" | "password" | "invite">("temporary");
  const [password, setPassword] = useState("");
  const [mustChange, setMustChange] = useState(true);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [touchedUser, setTouchedUser] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"employee" | "admin">("employee");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState(options.departments[0]?.value ?? "");
  const [shift, setShift] = useState(options.shifts[0]?.value ?? "");
  const [teams, setTeams] = useState<string[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [available, setAvailable] = useState<boolean | null>(null);
  const checkSeq = useRef(0);

  const suggested = name.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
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
    setTitle("");
    setTeams([]);
    setProjects([]);
    setError(null);
    setFields({});
  };

  return (
    <>
      <Button onClick={() => (seatsLeft > 0 ? setOpen(true) : toast.error("All seats are used. Ask DreamPulse to add seats to your plan."))}>
        <Plus /> New employee
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            if (result) router.refresh();
            reset();
          }
        }}
      >
        <SheetContent
          title={result ? (result.invited ? "Invite sent" : "Employee created") : "New employee"}
          description={result ? (result.invited ? "They get an email to choose a password. The link works once and expires in 24 hours." : result.password ? "Share these details privately. The password is shown only once." : "Share the sign-in details privately.") : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left on your plan.`}
        >
          {result ? (
            <div className="space-y-5">
              <CopyField label="Sign in with" value={result.email ?? result.signIn} />
              {result.email ? <CopyField label="Or" value={result.signIn} /> : null}
              {result.password ? <CopyField label="Temporary password" value={result.password} /> : null}
              <p className="text-sm text-muted">
                {result.invited
                  ? `The invite went to ${result.email}. After accepting it they sign in on the web or in the desktop app.`
                  : result.password
                    ? "They choose their own password the first time they sign in, on the web or in the desktop app."
                    : "They sign in with the password you set."}
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={reset}>
                  <UserPlus /> Add another
                </Button>
                <Button onClick={() => setOpen(false)}>Done</Button>
              </div>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                start(async () => {
                  const res = await createEmployee({
                    company: companyId, full_name: name, username, email, role, title: title || undefined, department: department || undefined, shift: shift || undefined, teams, projects,
                    access, password: access === "password" ? password : undefined, must_change: mustChange,
                  });
                  if (res.ok) {
                    setResult(res.data);
                    toast.success(`${name} added`);
                  } else {
                    setFields(res.fieldErrors ?? {});
                    setError(res.fieldErrors ? null : res.error);
                  }
                });
              }}
            >
              <FormError message={error} />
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
                <Field label="Work email" htmlFor="ne-email" error={fields.email} hint={access === "invite" ? "Required for an invite." : "Optional. Without it they sign in with the company code and username."}>
                  <Input id="ne-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label="Job title" htmlFor="ne-title">
                  <Input id="ne-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Guest support" />
                </Field>
                <Field label="Department" htmlFor="ne-dept">
                  <Select id="ne-dept" value={department || "none"} onValueChange={(x) => setDepartment(x === "none" ? "" : x)} options={[{ value: "none", label: "No department" }, ...options.departments]} />
                </Field>
                <Field label="Shift" htmlFor="ne-shift">
                  <Select id="ne-shift" value={shift || "none"} onValueChange={(x) => setShift(x === "none" ? "" : x)} options={[{ value: "none", label: "No shift" }, ...options.shifts]} />
                </Field>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-fg">Access</p>
                <Segmented
                  aria-label="Access"
                  value={access}
                  onValueChange={(v) => setAccess(v as typeof access)}
                  items={[
                    { value: "temporary", label: "Temporary password" },
                    { value: "password", label: "Set a password" },
                    { value: "invite", label: "Email an invite" },
                  ]}
                />
                {access === "password" ? (
                  <div className="mt-3 space-y-3">
                    <Field label="Password" htmlFor="ne-password" error={fields.password} hint="At least 10 characters. Share it privately.">
                      <Input id="ne-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={10} maxLength={128} required />
                    </Field>
                    <label className="flex items-center justify-between gap-3 text-sm text-fg">
                      Ask them to change it at first sign-in
                      <Switch checked={mustChange} onCheckedChange={setMustChange} aria-label="Ask them to change it at first sign-in" />
                    </label>
                  </div>
                ) : access === "invite" ? (
                  <p className="mt-2 text-xs text-muted">We email a link to choose a password. Nothing is shared by you.</p>
                ) : (
                  <p className="mt-2 text-xs text-muted">We generate a password for you to share. They replace it at first sign-in.</p>
                )}
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-fg">Role</p>
                <Segmented
                  aria-label="Role"
                  value={role}
                  onValueChange={(v) => setRole(v as "employee" | "admin")}
                  items={[
                    { value: "employee", label: "Employee" },
                    { value: "admin", label: "Admin" },
                  ]}
                />
                {role === "admin" ? <p className="mt-2 text-xs text-accent">Admins see everyone’s time and can reveal captures (logged).</p> : null}
              </div>
              <TagPicker label="Teams" options={options.teams} value={teams} onChange={setTeams} />
              <TagPicker label="Projects" options={options.projects} value={projects} onChange={setProjects} />
              <div className="rounded-[12px] border border-border bg-surface-2 px-4 py-3 text-sm">
                <p className="text-muted">They will sign in with</p>
                <p className="mt-1 font-mono text-fg">
                  {email || `${companySlug} / ${username || "username"}`}
                </p>
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-5">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending} disabled={available === false}>
                  {access === "invite" ? "Send invite" : "Create employee"}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Dialog>
    </>
  );
}

type MemberLite = { user_id: string; name: string; role: string; title: string | null; department_id: string | null; status: string; is_owner: boolean };

export function MemberMenu({ companyId, member, isSelf, departments }: { companyId: string; member: MemberLite; isSelf: boolean; departments: SelectOption[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState<null | "deactivate" | "reactivate" | "reset" | "delete">(null);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState<string | null>(null);
  const [role, setRole] = useState(member.role);
  const [title, setTitle] = useState(member.title ?? "");
  const [dept, setDept] = useState(member.department_id ?? "");
  const locked = member.is_owner || isSelf;

  const done = (msg?: string) => {
    if (msg) toast.success(msg);
    router.refresh();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${member.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-52">
          <DropdownMenuItem onSelect={() => setEdit(true)}>
            <Pencil className="size-4" /> Edit details
          </DropdownMenuItem>
          {!locked ? (
            <DropdownMenuItem onSelect={() => setConfirm("reset")}>
              <KeyRound className="size-4" /> Reset password
            </DropdownMenuItem>
          ) : null}
          {!locked ? <DropdownMenuSeparator /> : null}
          {!locked && member.status === "active" ? (
            <DropdownMenuItem onSelect={() => setConfirm("deactivate")} tone="danger">
              <UserMinus className="size-4" /> Deactivate
            </DropdownMenuItem>
          ) : null}
          {!locked && member.status !== "active" ? (
            <DropdownMenuItem onSelect={() => setConfirm("reactivate")}>
              <UserPlus className="size-4" /> Reactivate
            </DropdownMenuItem>
          ) : null}
          {!locked && member.status !== "active" ? (
            <DropdownMenuItem onSelect={() => setConfirm("delete")} tone="danger">
              <Trash2 className="size-4" /> Delete permanently
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent title={`Edit ${member.name}`}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await updateMember({ company: companyId, user: member.user_id, role: locked ? undefined : (role as "admin" | "employee"), title, department: dept || null });
                if (res.ok) {
                  setEdit(false);
                  done("Saved");
                } else toast.error(res.error);
              });
            }}
          >
            <Field label="Job title" htmlFor={`t-${member.user_id}`}>
              <Input id={`t-${member.user_id}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Department" htmlFor={`d-${member.user_id}`}>
              <Select id={`d-${member.user_id}`} value={dept || "none"} onValueChange={(x) => setDept(x === "none" ? "" : x)} options={[{ value: "none", label: "No department" }, ...departments]} />
            </Field>
            {!locked ? (
              <div>
                <p className="mb-2 text-sm font-medium text-fg">Role</p>
                <Segmented aria-label="Role" value={role} onValueChange={setRole} items={[{ value: "employee", label: "Employee" }, { value: "admin", label: "Admin" }]} />
              </div>
            ) : (
              <p className="text-xs text-muted">{member.is_owner ? "The owner’s role cannot be changed." : "You cannot change your own role."}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEdit(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm === "deactivate" || confirm === "reactivate"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "deactivate" ? `Deactivate ${member.name}?` : `Reactivate ${member.name}?`}
        description={
          confirm === "deactivate"
            ? "They are signed out everywhere, any running timer stops, and their devices stop sending data. Their history stays. The seat is freed."
            : "They can sign in again and use a seat."
        }
        confirmLabel={confirm === "deactivate" ? "Deactivate" : "Reactivate"}
        tone={confirm === "deactivate" ? "danger" : "primary"}
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const res = await updateMember({ company: companyId, user: member.user_id, status: confirm === "deactivate" ? "deactivated" : "active" });
            setConfirm(null);
            if (res.ok) done(confirm === "deactivate" ? "Deactivated" : "Reactivated");
            else toast.error(res.error);
          })
        }
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(o) => {
          if (!o) {
            setConfirm(null);
            setReason("");
          }
        }}
        title={`Delete ${member.name} permanently?`}
        description="Removes their time, leave, devices, activity and captures in this company. This cannot be undone. The audit log keeps a record that you did it. Export their timesheet first if you need it for payroll."
        confirmLabel="Delete permanently"
        confirmText="DELETE"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const res = await deleteMember({ company: companyId, user: member.user_id, reason });
            if (res.ok) {
              setConfirm(null);
              setReason("");
              toast.success(res.message ?? "Deleted");
              router.push("/app/people?status=deactivated");
              router.refresh();
            } else toast.error(res.fieldErrors?.reason ?? res.error);
          })
        }
      >
        <Field label="Reason" htmlFor={`del-${member.user_id}`} hint="At least 8 characters. Saved in the audit log.">
          <Input id={`del-${member.user_id}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "reset"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Reset ${member.name}’s password?`}
        description="Their current password stops working. You get a temporary one to share privately."
        confirmLabel="Reset password"
        tone="primary"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const res = await resetMemberPassword({ company: companyId, user: member.user_id });
            setConfirm(null);
            if (res.ok) setPassword(res.data.password);
            else toast.error(res.error);
          })
        }
      />
      <Dialog open={!!password} onOpenChange={(o) => !o && setPassword(null)}>
        <DialogContent title="Temporary password" description="Shown once. They must choose a new password when they sign in.">
          {password ? <CopyField label="Password" value={password} /> : null}
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setPassword(null)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
