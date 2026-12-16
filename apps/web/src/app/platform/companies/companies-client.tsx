"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Archive, Check, CreditCard, Eye, MoreHorizontal, Pause, Play, Plus } from "lucide-react";
import { PLANS } from "@dreampulse/config";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FormDialogContent,
  Input,
  Segmented,
  Select,
  Switch,
  Textarea,
  cn,
  toast,
} from "@dreampulse/ui";
import { checkSlug, createCompany, declineProvisioning, setCompanyPlan, setCompanyStatus } from "@/lib/actions/platform";
import { FormError } from "@/components/forms/form-error";

type Plan = "basic" | "pro" | "enterprise";
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

function PlanCards({ value, onChange }: { value: Plan; onChange: (p: Plan) => void }) {
  return (
    <div role="radiogroup" aria-label="Subscription" className="grid gap-3 sm:grid-cols-3">
      {(["basic", "pro", "enterprise"] as const).map((p) => {
        const on = value === p;
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p)}
            className={cn("relative rounded-[14px] border p-4 text-left transition-colors", on ? "border-primary/60 bg-copper" : "border-border bg-surface-2 hover:border-border-strong")}
          >
            {on ? <Check className="absolute top-4 right-4 size-4 text-fg" aria-hidden="true" /> : null}
            <span className="display block text-lg text-fg">{PLANS[p].name}</span>
            <span className="mt-1 block text-xs text-muted">${PLANS[p].pricePerSeat} per seat</span>
            <span className="mt-3 block text-xs text-faint">{PLANS[p].summary}</span>
          </button>
        );
      })}
    </div>
  );
}

type Request = { id: string; company_name: string; contact_name: string; contact_email: string; seats: number; plan: Plan; source: string; billing?: "monthly" | "annual" };

/** "New company" button with the form in a pop-up. Opens by itself when it was reached from a request. */
export function CreateCompanySheet({ startOpen, ...form }: { request: Request | null; zones: string[]; startOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o && startOpen) router.replace("/platform/companies");
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus /> New company
        </Button>
      </DialogTrigger>
      <FormDialogContent icon={<Building2 />} className="max-w-3xl" title="Create company" description={form.request ? `From a ${form.request.source.replace(/_/g, " ")} request` : "Creates the company, its subscription and its first admin"}>
        <CreateCompany {...form} />
      </FormDialogContent>
    </Dialog>
  );
}

function CreateCompany({ request, zones }: { request: Request | null; zones: string[] }) {
  const router = useRouter();
  const [name, setName] = useState(request?.company_name ?? "");
  const [slug, setSlug] = useState(slugify(request?.company_name ?? ""));
  const [slugTouched, setSlugTouched] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [timezone, setTimezone] = useState("Europe/Berlin");
  const [region, setRegion] = useState<"eu-central" | "us-east" | "ap-southeast">("eu-central");
  const [plan, setPlan] = useState<Plan>(request?.plan ?? "pro");
  const [seats, setSeats] = useState(request?.seats ?? 25);
  const [billing, setBilling] = useState<"monthly" | "annual">(request?.billing ?? "monthly");
  const [adminName, setAdminName] = useState(request?.contact_name ?? "");
  const [adminEmail, setAdminEmail] = useState(request?.contact_email ?? "");
  const [mfa, setMfa] = useState(true);
  const [mode, setMode] = useState<"invite" | "password">("invite");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ password: string | null; email: string; invited: boolean; existingUser: boolean; slug: string } | null>(null);
  const [pending, start] = useTransition();
  const seq = useRef(0);

  if (!slugTouched && slug !== slugify(name)) setSlug(slugify(name));
  const [checkedFor, setCheckedFor] = useState(slug);
  if (checkedFor !== slug) {
    setCheckedFor(slug);
    setAvailable(null);
  }
  useEffect(() => {
    if (slug.length < 3) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      const r = await checkSlug({ slug });
      if (n === seq.current) setAvailable(r.ok ? r.data : false);
    }, 300);
    return () => clearTimeout(t);
  }, [slug]);

  const monthly = seats * PLANS[plan].pricePerSeat;
  const reset = () => {
    setResult(null);
    setName("");
    setSlugTouched(false);
    setAdminName("");
    setAdminEmail("");
    setErrors({});
    setError(null);
    if (request) router.replace("/platform/companies");
  };

  if (result)
    return (
      <div>
        <h2 className="text-[15px] font-semibold text-fg">Company created</h2>
        <p className="mt-1 text-sm text-muted">
          {result.existingUser
            ? `${result.email} already had a DreamPulse account and is now the owner.`
            : result.invited
              ? `An invite was sent to ${result.email}. The link lets them set a password.`
              : "Share the temporary password privately. It is shown once."}
        </p>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Company code</dt>
            <dd className="font-mono text-fg">{result.slug}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Owner</dt>
            <dd className="text-fg">{result.email}</dd>
          </div>
          {result.password ? (
            <div className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface-2 px-3.5 py-2.5">
              <code className="font-mono text-fg">{result.password}</code>
              <Button size="xs" variant="secondary" onClick={() => void navigator.clipboard.writeText(result.password!).then(() => toast.success("Copied"))}>
                Copy
              </Button>
            </div>
          ) : null}
        </dl>
        <div className="mt-6 flex justify-end">
          <Button onClick={reset}>Create another</Button>
        </div>
      </div>
    );

  return (
    <form
      id="create"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await createCompany({ name, slug, timezone, region, plan, seats, billing, admin_name: adminName, admin_email: adminEmail, require_mfa: mfa, mode, request: request?.source === "quote" ? undefined : request?.id, quote: request?.source === "quote" ? request.id : undefined });
          if (r.ok) {
            setResult({ ...r.data, slug });
            toast.success(`${name} is live`);
            router.refresh();
          } else {
            setErrors(r.fieldErrors ?? {});
            setError(r.fieldErrors ? null : r.error);
          }
        });
      }}
    >
      <div className="mb-4 flex justify-end empty:hidden">
        {request ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              start(async () => {
                const r = await declineProvisioning({ id: request.id });
                if (r.ok) {
                  toast.success(r.message ?? "Declined");
                  router.replace("/platform/companies");
                  router.refresh();
                } else toast.error(r.error);
              })
            }
          >
            Decline request
          </Button>
        ) : null}
      </div>
      <div className="mb-4 empty:hidden">
        <FormError message={error} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name" htmlFor="cc-name" error={errors.name}>
          <Input id="cc-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} />
        </Field>
        <Field label="Company code" htmlFor="cc-slug" error={errors.slug} trailing={available === null ? null : available ? <span className="text-xs text-success">Available</span> : <span className="text-xs text-danger">Taken</span>}>
          <Input
            id="cc-slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase());
            }}
            required
            className="font-mono"
          />
        </Field>
        <Field label="Time zone" htmlFor="cc-tz">
          <Select id="cc-tz" value={timezone} onValueChange={setTimezone} options={zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))} />
        </Field>
        <Field label="Data region" htmlFor="cc-region">
          <Select
            id="cc-region"
            value={region}
            onValueChange={(r) => setRegion(r as typeof region)}
            options={[
              { value: "eu-central", label: "eu-central (Frankfurt)" },
              { value: "us-east", label: "us-east (Virginia)" },
              { value: "ap-southeast", label: "ap-southeast (Singapore)" },
            ]}
          />
        </Field>
      </div>
      <p className="mt-5 mb-2 text-sm font-medium text-fg">Subscription</p>
      <PlanCards value={plan} onChange={setPlan} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Seats" htmlFor="cc-seats" error={errors.seats}>
          <Input id="cc-seats" type="number" min={1} max={10000} value={seats} onChange={(e) => setSeats(Math.max(1, Number(e.target.value)))} />
        </Field>
        <Field label="Billing" htmlFor="cc-billing">
          <Select id="cc-billing" value={billing} onValueChange={(b) => setBilling(b as typeof billing)} options={[{ value: "monthly", label: "Monthly · invoice" }, { value: "annual", label: "Annual · invoice" }]} />
        </Field>
      </div>
      <div className="mt-6 border-t border-border pt-5">
        <p className="mb-3 text-sm font-medium text-fg">First company admin</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="cc-admin" error={errors.admin_name}>
            <Input id="cc-admin" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
          </Field>
          <Field label="Email" htmlFor="cc-email" error={errors.admin_email}>
            <Input id="cc-email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
          </Field>
        </div>
        <div className="mt-4 flex items-start justify-between gap-4">
          <label htmlFor="cc-mfa" className="cursor-pointer">
            <span className="block text-sm text-fg">Require two-step verification</span>
            <span className="block text-xs text-muted">Admins enrol before the dashboard opens</span>
          </label>
          <Switch id="cc-mfa" checked={mfa} onCheckedChange={setMfa} />
        </div>
        <div className="mt-4">
          <Segmented aria-label="How the admin signs in" value={mode} onValueChange={(m) => setMode(m as typeof mode)} items={[{ value: "invite", label: "Send invite link" }, { value: "password", label: "Temporary password" }]} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-border pt-5">
        <div>
          <p className="text-xs text-muted">Starts at</p>
          <p className="display text-3xl text-fg">
            ${(billing === "annual" ? monthly * 12 : monthly).toLocaleString()}
            <span className="text-base text-muted">/{billing === "annual" ? "year" : "month"}</span>
          </p>
          <p className="text-xs text-faint">
            {seats} seats × ${PLANS[plan].pricePerSeat}, {PLANS[plan].name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={reset}>
            Clear
          </Button>
          <Button type="submit" loading={pending} disabled={available === false}>
            Create company
          </Button>
        </div>
      </div>
    </form>
  );
}

type CompanyLite = { id: string; name: string; status: string; plan: Plan; seats: number; used: number };

export function CompanyMenu({ company }: { company: CompanyLite }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "plan" | "suspended" | "archived" | "active">(null);
  const [plan, setPlan] = useState<Plan>(company.plan);
  const [seats, setSeats] = useState(company.seats);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const close = () => {
    setMode(null);
    setReason("");
  };
  const finish = (r: { ok: boolean; error?: string; message?: string; fieldErrors?: Record<string, string> }) => {
    if (r.ok) {
      toast.success(r.message ?? "Saved");
      close();
      router.refresh();
    } else toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error);
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${company.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-52">
          <DropdownMenuItem onSelect={() => router.push(`/platform/companies/${company.id}`)}>
            <Eye /> Open
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setMode("plan")}>
            <CreditCard /> Change plan or seats
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {company.status === "active" ? (
            <DropdownMenuItem onSelect={() => setMode("suspended")}>
              <Pause /> Suspend
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => setMode("active")}>
              <Play /> Reactivate
            </DropdownMenuItem>
          )}
          {company.status !== "archived" ? (
            <DropdownMenuItem tone="danger" onSelect={() => setMode("archived")}>
              <Archive /> Archive
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={mode !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent
          className={mode === "plan" ? "max-w-2xl" : undefined}
          title={mode === "plan" ? `Plan for ${company.name}` : mode === "suspended" ? `Suspend ${company.name}?` : mode === "archived" ? `Archive ${company.name}?` : `Reactivate ${company.name}?`}
          description={
            mode === "plan"
              ? `${company.used} seats in use.`
              : mode === "suspended"
                ? "Nobody in the company can open DreamPulse and desktop apps stop recording time. Nothing is deleted, and you can reactivate it at any time."
                : mode === "archived"
                  ? "The company is closed. Data is kept until the retention schedule removes it."
                  : "People can sign in again."
          }
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                if (mode === "plan") finish(await setCompanyPlan({ company: company.id, plan, seats }));
                else if (mode) finish(await setCompanyStatus({ company: company.id, status: mode, reason }));
              });
            }}
          >
            {mode === "plan" ? (
              <>
                <PlanCards value={plan} onChange={setPlan} />
                <Field label="Seats" htmlFor={`seats-${company.id}`} hint={`At least ${company.used}`}>
                  <Input id={`seats-${company.id}`} type="number" min={Math.max(1, company.used)} value={seats} onChange={(e) => setSeats(Number(e.target.value))} className="w-40" />
                </Field>
                <p className="text-sm text-muted">
                  New price ${(seats * PLANS[plan].pricePerSeat).toLocaleString()}/month
                </p>
              </>
            ) : (
              <Field label="Reason" htmlFor={`reason-${company.id}`} hint="Recorded in the audit log">
                <Textarea id={`reason-${company.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} required minLength={8} maxLength={300} autoFocus />
              </Field>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" loading={pending} variant={mode === "archived" || mode === "suspended" ? "danger" : "primary"}>
                {mode === "plan" ? "Save plan" : mode === "suspended" ? "Suspend" : mode === "archived" ? "Archive" : "Reactivate"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
