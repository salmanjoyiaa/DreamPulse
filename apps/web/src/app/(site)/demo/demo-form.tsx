"use client";
import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@dreampulse/ui";
import { FormError } from "@/components/forms/form-error";
import { requestDemo } from "@/lib/actions/demo";

export function DemoForm({ topic, plan }: { topic: "demo" | "pricing" | "security"; plan?: string }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [teamSize, setTeamSize] = useState("");

  if (sent)
    return (
      <div className="card flex flex-col items-center p-10 text-center" role="status">
        <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
        <h2 className="mt-5 text-xl font-medium text-fg">Thanks, we have it.</h2>
        <p className="mt-2 text-muted">We will reply within one working day.</p>
      </div>
    );

  return (
    <form
      className="card space-y-5 p-7"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await requestDemo({
            full_name: String(fd.get("full_name") ?? ""),
            email: String(fd.get("email") ?? ""),
            company: String(fd.get("company") ?? ""),
            team_size: teamSize as "1-10",
            topic,
            message: String(fd.get("message") ?? "") || undefined,
            website: String(fd.get("website") ?? "") || undefined,
          });
          if (r.ok) setSent(true);
          else {
            setErrors(r.fieldErrors ?? {});
            setError(r.fieldErrors ? null : r.error);
          }
        });
      }}
    >
      <FormError message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="d-name" error={errors.full_name}>
          <Input id="d-name" name="full_name" autoComplete="name" required aria-invalid={!!errors.full_name} />
        </Field>
        <Field label="Work email" htmlFor="d-email" error={errors.email}>
          <Input id="d-email" name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} />
        </Field>
        <Field label="Company" htmlFor="d-company" error={errors.company}>
          <Input id="d-company" name="company" autoComplete="organization" required aria-invalid={!!errors.company} />
        </Field>
        <Field label="Team size" htmlFor="d-size" error={errors.team_size}>
          <Select id="d-size" value={teamSize} onValueChange={setTeamSize} placeholder="Choose" aria-invalid={!!errors.team_size} options={["1-10", "11-50", "51-200", "201-1000", "1000+"].map((v) => ({ value: v, label: `${v} people` }))} />
        </Field>
      </div>
      <Field label={topic === "security" ? "What did you find?" : "Anything we should know?"} htmlFor="d-msg" hint={plan ? `Interested in the ${plan} plan` : undefined}>
        <Textarea id="d-msg" name="message" rows={4} maxLength={2000} />
      </Field>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="d-website">Website</label>
        <input id="d-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {topic === "security" ? "Send report" : "Request a demo"}
      </Button>
      <p className="text-xs text-faint">We use your details only to reply. See our privacy policy.</p>
    </form>
  );
}
