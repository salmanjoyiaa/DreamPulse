"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { Button, Field, Input } from "@dreampulse/ui";
import { login } from "@/lib/actions/auth";
import { FormError } from "@/components/forms/form-error";

const schema = z.object({
  identifier: z.string().trim().min(3, "Enter your email or company / username"),
  password: z.string().min(1, "Enter your password"),
});

export function LoginForm({ next }: { next?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { identifier: "", password: "" } });
  const errs = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    setError(null);
    start(async () => {
      const res = await login({ ...values, next });
      if (res && !res.ok) setError(res.error);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <Field label="Email or company / username" htmlFor="identifier" error={errs.identifier?.message} hint="For example dream-stays / daniel.reyes">
        <Input id="identifier" autoComplete="username" autoFocus aria-invalid={!!errs.identifier} {...form.register("identifier")} />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        error={errs.password?.message}
        trailing={
          <Link href="/forgot-password" className="text-xs text-muted hover:text-fg">
            Forgot password?
          </Link>
        }
      >
        <div className="relative">
          <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="pr-11" aria-invalid={!!errs.password} {...form.register("password")} />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-fg" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
