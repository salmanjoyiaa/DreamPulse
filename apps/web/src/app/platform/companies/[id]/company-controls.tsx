"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Save, UserPlus } from "lucide-react";
import { PLAN_FEATURES } from "@dreampulse/config";
import { Button, Chip, Dialog, DialogContent, Field, Input, Switch, toast } from "@dreampulse/ui";
import { addCompanyAdmin, setCompanyFeatures } from "@/lib/actions/platform";

const CORE = new Set(["attendance", "breaks"]);
const ORDER = Object.keys(PLAN_FEATURES).filter((f) => !CORE.has(f));

/** Switches each feature on or off for one company. Plan defaults are marked; overrides are saved. */
export function FeatureSwitches({ company, plan, overrides }: { company: string; plan: string[]; overrides: Record<string, boolean> }) {
  const router = useRouter();
  const effective = (o: Record<string, boolean>) => Object.fromEntries(ORDER.map((f) => [f, o[f] ?? plan.includes(f)]));
  const [state, setState] = useState<Record<string, boolean>>(() => effective(overrides));
  const [pending, start] = useTransition();
  const dirty = ORDER.some((f) => state[f] !== effective(overrides)[f]);

  const save = () =>
    start(async () => {
      // Store only differences from the plan, so a plan change still applies to the rest.
      const diff = Object.fromEntries(ORDER.filter((f) => state[f] !== plan.includes(f)).map((f) => [f, state[f]!]));
      const r = await setCompanyFeatures({ company, overrides: diff });
      if (r.ok) {
        toast.success(r.message ?? "Saved");
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div>
      <ul className="divide-y divide-border">
        {ORDER.map((f) => {
          const id = `feature-${f}`;
          const custom = state[f] !== plan.includes(f);
          return (
            <li key={f} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm text-fg">
                {PLAN_FEATURES[f]!.label}
                {PLAN_FEATURES[f]!.roadmap ? <Chip tone="neutral">Roadmap</Chip> : null}
                {custom ? <Chip tone="violet">{state[f] ? "Added" : "Removed"}</Chip> : plan.includes(f) ? <span className="text-xs text-faint">in plan</span> : null}
              </label>
              <Switch id={id} checked={!!state[f]} onCheckedChange={(on) => setState((s) => ({ ...s, [f]: on }))} />
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <Button onClick={save} loading={pending} disabled={!dirty}>
          <Save /> Save features
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => setState(effective(overrides))}>
            Discard
          </Button>
        ) : null}
        <span className="text-xs text-faint">Clock in and out and breaks are always on.</span>
      </div>
    </div>
  );
}

export function AddAdminButton({ company, companyName }: { company: string; companyName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ email: string; password: string | null } | null>(null);
  const [pending, start] = useTransition();

  const close = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setName("");
      setEmail("");
      setErrors({});
      setResult(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <UserPlus /> Add admin
      </Button>
      <DialogContent title={result ? "Admin added" : `Add an admin to ${companyName}`} description={result ? undefined : "A new account gets a temporary password. An existing account is made admin of this company."}>
        {result ? (
          <div className="space-y-4 text-sm">
            <p className="text-muted">
              <span className="text-fg">{result.email}</span> is now an admin.
            </p>
            {result.password ? (
              <div className="rounded-xl border border-border bg-surface-2 p-4">
                <p className="text-xs text-muted">Temporary password (shown once; they must change it at first sign-in)</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <code className="font-mono text-base text-fg">{result.password}</code>
                  <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(result.password!).then(() => toast.success("Copied"))}>
                    <Copy /> Copy
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-muted">They already had an account and sign in with their existing password.</p>
            )}
            <Button className="w-full" onClick={() => close(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await addCompanyAdmin({ company, name, email });
                if (r.ok) {
                  setResult(r.data);
                  router.refresh();
                } else {
                  setErrors(r.fieldErrors ?? {});
                  toast.error(r.error);
                }
              });
            }}
          >
            <Field label="Full name" htmlFor="admin-name" error={errors.name}>
              <Input id="admin-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required />
            </Field>
            <Field label="Work email" htmlFor="admin-email" error={errors.email}>
              <Input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" required />
            </Field>
            <Button type="submit" className="w-full" loading={pending}>
              Add admin
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
