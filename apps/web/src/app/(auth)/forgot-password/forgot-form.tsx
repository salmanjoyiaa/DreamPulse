"use client";
import { useState, useTransition } from "react";
import { Button, Field, Input } from "@dreampulse/ui";
import { requestPasswordReset } from "@/lib/actions/auth";
import { FormError, FormNotice } from "@/components/forms/form-error";

export function ForgotForm() {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  if (sent)
    return <FormNotice>If an account exists for {email}, a reset link is on its way. The link works once and expires in one hour.</FormNotice>;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await requestPasswordReset({ email });
          if (res.ok) setSent(true);
          else setError(res.error);
        });
      }}
    >
      <FormError message={error} />
      <Field label="Work email" htmlFor="email">
        <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Send reset link
      </Button>
    </form>
  );
}
