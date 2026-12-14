"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, ShieldPlus, UserMinus } from "lucide-react";
import { Button, ConfirmDialog, Dialog, DialogContent, Field, Input, toast } from "@dreampulse/ui";
import { addPlatformAdmin, removePlatformAdmin } from "@/lib/actions/platform";

export function AddSuperAdmin() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<{ email: string; password: string | null } | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [pending, start] = useTransition();
  const close = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setEmail("");
      setName("");
      setResult(null);
      setError(undefined);
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <Button size="sm" onClick={() => setOpen(true)}>
        <ShieldPlus /> Add super admin
      </Button>
      <DialogContent title={result ? "Super admin added" : "Add a super admin"} description={result ? undefined : "Super admins see every company and can change plans, features and policies. Add only people who run DreamPulse."}>
        {result ? (
          <div className="space-y-4 text-sm">
            <p className="text-muted"><span className="text-fg">{result.email}</span> is now a super admin.</p>
            {result.password ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 p-4">
                <code className="font-mono text-base text-fg">{result.password}</code>
                <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(result.password!).then(() => toast.success("Copied"))}>
                  <Copy /> Copy
                </Button>
              </div>
            ) : null}
            <Button className="w-full" onClick={() => close(false)}>Done</Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await addPlatformAdmin({ email, name });
                if (r.ok) {
                  setResult(r.data);
                  router.refresh();
                } else {
                  setError(r.fieldErrors?.email ?? r.error);
                }
              });
            }}
          >
            <Field label="Email" htmlFor="sa-email" error={error}>
              <Input id="sa-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
            </Field>
            <Field label="Full name" htmlFor="sa-name" hint="Used only when the account is new.">
              <Input id="sa-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </Field>
            <Button type="submit" className="w-full" loading={pending}>Add super admin</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function RemoveSuperAdmin({ user, name, self }: { user: string; name: string; self: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  if (self) return <span className="text-xs text-faint">you</span>;
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`Remove ${name} as super admin`}>
        <UserMinus /> Remove
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Remove ${name}?`}
        description="They lose access to the platform console at their next page load. Their company memberships are not changed."
        confirmLabel="Remove super admin"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const r = await removePlatformAdmin({ user });
            if (r.ok) {
              toast.success(r.message ?? "Removed");
              setOpen(false);
              router.refresh();
            } else toast.error(r.error);
          })
        }
      />
    </>
  );
}
