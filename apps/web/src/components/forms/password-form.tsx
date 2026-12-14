"use client";
import { useState, useTransition } from "react";
import { Button, Field, Input } from "@dreampulse/ui";
import { setNewPassword } from "@/lib/actions/auth";
import { FormError } from "./form-error";

export function PasswordForm({ next, submitLabel = "Save password" }: { next?: string; submitLabel?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        setFields({});
        start(async () => {
          const res = await setNewPassword({ password: String(fd.get("password")), confirm: String(fd.get("confirm")), next });
          if (res && !res.ok) {
            setError(res.fieldErrors ? null : res.error);
            setFields(res.fieldErrors ?? {});
          }
        });
      }}
    >
      <FormError message={error} />
      <Field label="New password" htmlFor="password" error={fields.password} hint="At least 10 characters, letters and numbers.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} autoFocus />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={fields.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
