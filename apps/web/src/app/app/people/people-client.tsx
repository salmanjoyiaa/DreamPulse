"use client";
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { KeyRound, MoreHorizontal, Pencil, Plus, Search, Trash2, UserMinus, UserPlus } from "lucide-react";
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
  toast,
  type SelectOption,
} from "@dreampulse/ui";
import { deleteMember, resetMemberPassword, updateMember } from "@/lib/actions/people";
import { CopyField } from "@/components/admin/copy-field";
import { EmployeeDialog, type EmployeeOptions } from "@/components/admin/employee-dialog";
import { CreatableSelect, QuickDepartment } from "@/components/admin/quick-create";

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

export function NewEmployee({ companyId, companySlug, seatsLeft, defaultOpen, options }: { companyId: string; companySlug: string; seatsLeft: number; defaultOpen?: boolean; options: EmployeeOptions }) {
  const [open, setOpen] = useState(!!defaultOpen && seatsLeft > 0);
  return (
    <>
      <Button onClick={() => (seatsLeft > 0 ? setOpen(true) : toast.error("All seats are used. Ask DreamPulse to add seats to your plan."))}>
        <Plus /> New employee
      </Button>
      <EmployeeDialog companyId={companyId} companySlug={companySlug} seatsLeft={seatsLeft} options={options} open={open} onOpenChange={setOpen} />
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
              <CreatableSelect id={`d-${member.user_id}`} companyId={companyId} options={departments} value={dept} onChange={setDept} none="No department" create={QuickDepartment} createLabel="New department" />
            </Field>
            {!locked ? (
              <div>
                <p className="mb-2 text-sm font-medium text-fg">Role</p>
                <Segmented aria-label="Role" value={role} onValueChange={setRole} items={[{ value: "employee", label: "Employee" }, { value: "admin", label: "Admin" }]} />
                {role === "admin" && member.role !== "admin" ? <p className="mt-2 text-xs text-accent">Admins manage the company and do not clock in. A running timer stops when you save.</p> : null}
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
