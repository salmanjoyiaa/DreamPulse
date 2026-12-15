"use client";
import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Send, Users } from "lucide-react";
import { PLANS, toE164 } from "@dreampulse/config";
import { Button, Checkbox, Field, Input, Segmented, Select, Textarea, cn } from "@dreampulse/ui";
import { FormError } from "@/components/forms/form-error";
import { PhoneInput, guessCountry } from "@/components/forms/phone-input";
import { requestQuote } from "@/lib/actions/quote";

type Plan = "basic" | "pro" | "enterprise";
const STARTS = [
  { value: "asap", label: "As soon as possible" },
  { value: "1-month", label: "Within a month" },
  { value: "3-months", label: "Within three months" },
  { value: "exploring", label: "Just exploring" },
];
const QUICK = [10, 25, 50, 100, 250, 500];

/** Request-a-quotation form. Goes to the platform team's inbox; nothing is charged. */
export function QuoteForm({ defaultPlan = "pro" }: { defaultPlan?: Plan }) {
  const [v, setV] = useState({ full_name: "", email: "", company: "", job_title: "", employees: "", message: "", website: "" });
  const [country, setCountry] = useState("US");
  const [phone, setPhone] = useState("");
  const [plan, setPlan] = useState<Plan>(defaultPlan);
  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const [startBy, setStartBy] = useState("1-month");
  const [consent, setConsent] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    // The visitor's region is only known in the browser (after hydration).
    const t = setTimeout(() => setCountry(guessCountry()), 0);
    // Plan cards above link here with data-plan; preselect that plan.
    const onClick = (e: MouseEvent) => {
      const p = (e.target as Element | null)?.closest?.("[data-plan]")?.getAttribute("data-plan");
      if (p === "basic" || p === "pro" || p === "enterprise") setPlan(p);
    };
    document.addEventListener("click", onClick);
    return () => {
      clearTimeout(t);
      document.removeEventListener("click", onClick);
    };
  }, []);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  const n = Number(v.employees);
  const listPrice = n > 0 ? n * PLANS[plan].pricePerSeat : 0;

  if (sent)
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center" role="status">
        <span className="flex size-14 items-center justify-center rounded-full bg-success/15 text-success">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </span>
        <h3 className="display mt-5 text-2xl text-fg">Request received</h3>
        <p className="mt-2 max-w-sm text-sm text-muted">{sent} We’ll send the quote to {v.email}.</p>
      </div>
    );

  return (
    <form
      noValidate
      className="grid gap-5 p-6 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const e164 = toE164(country, phone);
        const local: Record<string, string> = {};
        if (!e164) local.phone = "Enter a valid number for the selected country";
        if (!consent) local.consent = "Please agree so we can contact you";
        if (Object.keys(local).length) {
          setFields(local);
          return;
        }
        start(async () => {
          const res = await requestQuote({ ...v, phone: e164!, country, plan, billing, start_by: startBy as "asap", employees: v.employees, consent: true });
          if (res.ok) setSent(res.message ?? "Thanks.");
          else {
            setFields(res.fieldErrors ?? {});
            setError(res.fieldErrors ? null : res.error);
          }
        });
      }}
    >
      <FormError message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" htmlFor="q-name" error={fields.full_name}>
          <Input id="q-name" autoComplete="name" value={v.full_name} onChange={set("full_name")} maxLength={120} aria-invalid={!!fields.full_name || undefined} />
        </Field>
        <Field label="Work email" htmlFor="q-email" error={fields.email}>
          <Input id="q-email" type="email" autoComplete="email" inputMode="email" value={v.email} onChange={set("email")} maxLength={200} aria-invalid={!!fields.email || undefined} />
        </Field>
      </div>
      <Field label="Phone or WhatsApp" htmlFor="q-phone" error={fields.phone} hint="With country code, so we can call back if email bounces">
        <PhoneInput id="q-phone" country={country} number={phone} onCountry={setCountry} onNumber={setPhone} invalid={!!fields.phone} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Company" htmlFor="q-company" error={fields.company}>
          <Input id="q-company" autoComplete="organization" value={v.company} onChange={set("company")} maxLength={160} aria-invalid={!!fields.company || undefined} />
        </Field>
        <Field label="Your role" htmlFor="q-title" hint="Optional">
          <Input id="q-title" autoComplete="organization-title" value={v.job_title} onChange={set("job_title")} maxLength={120} />
        </Field>
      </div>

      <Field label="Expected number of employees" htmlFor="q-employees" error={fields.employees}>
        <div className="space-y-2">
          <div className="relative">
            <Users className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input id="q-employees" type="number" inputMode="numeric" min={1} max={100000} value={v.employees} onChange={set("employees")} className="pl-9 tabular" aria-invalid={!!fields.employees || undefined} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setV((x) => ({ ...x, employees: String(q) }))}
                className={cn("rounded-full border px-3 py-1 text-xs tabular transition-colors", n === q ? "border-primary/60 bg-primary/15 text-fg" : "border-border text-muted hover:border-border-strong hover:text-fg")}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Plan" htmlFor="q-plan">
          <Segmented aria-label="Plan" value={plan} onValueChange={(p) => setPlan(p as Plan)} items={(["basic", "pro", "enterprise"] as const).map((p) => ({ value: p, label: PLANS[p].name }))} />
        </Field>
        <Field label="Billing" htmlFor="q-billing">
          <Segmented aria-label="Billing" value={billing} onValueChange={(b) => setBilling(b as "monthly" | "annual")} items={[{ value: "monthly", label: "Monthly" }, { value: "annual", label: "Annual" }]} />
        </Field>
      </div>
      <Field label="When do you want to start?" htmlFor="q-start">
        <Select id="q-start" value={startBy} onValueChange={setStartBy} options={STARTS} />
      </Field>
      <Field label="Anything we should know?" htmlFor="q-message" hint="Optional: shifts, locations, integrations, how you run payroll">
        <Textarea id="q-message" rows={3} value={v.message} onChange={set("message")} maxLength={2000} />
      </Field>
      {/* Honeypot: hidden from people and screen readers. */}
      <input type="text" name="website" value={v.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      {listPrice > 0 ? (
        <div className="flex items-center justify-between rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm">
          <span className="text-muted">Estimate at list price</span>
          <span className="text-fg tabular">
            ~${listPrice.toLocaleString("en-US")} / month <span className="text-muted">· volume & annual discounts in your quote</span>
          </span>
        </div>
      ) : null}

      <label className="flex items-start gap-3 text-sm text-muted">
        <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={!!fields.consent || undefined} className="mt-0.5" />
        <span>
          DreamPulse may contact me by email or phone about this quote. We don’t share your details or add you to a newsletter.
          {fields.consent ? <span className="mt-1 block text-xs text-danger">{fields.consent}</span> : null}
        </span>
      </label>
      <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto sm:justify-self-start">
        <Send /> Request a quotation
      </Button>
    </form>
  );
}
