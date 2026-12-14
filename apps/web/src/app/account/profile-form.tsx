"use client";
import { useState, useTransition } from "react";
import { Button, Field, Input, toast } from "@dreampulse/ui";
import { updateProfile } from "@/lib/actions/auth";

export function ProfileForm({ name, timezone }: { name: string; timezone: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await updateProfile({ full_name: String(fd.get("full_name")), timezone: String(fd.get("timezone") || "") });
          if (res.ok) {
            setError(undefined);
            toast.success("Profile saved");
          } else setError(res.error);
        });
      }}
    >
      <Field label="Full name" htmlFor="full_name" error={error}>
        <Input id="full_name" name="full_name" defaultValue={name} required maxLength={120} />
      </Field>
      <Field label="Time zone" htmlFor="timezone" hint="Leave empty to use your company’s.">
        <Input id="timezone" name="timezone" defaultValue={timezone} placeholder="Europe/Berlin" maxLength={64} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
