"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button, Checkbox, toast } from "@dreampulse/ui";
import { giveConsent } from "@/lib/actions/consent";

export function ConsentForm({ company, companyName, shared, never, next }: { company: string; companyName: string; shared: string[]; never: readonly string[]; next: string }) {
  const router = useRouter();
  const [agree, setAgree] = useState(false);
  const [busy, start] = useTransition();
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-bg-raised/60 p-4">
        <p className="mb-3 text-xs font-medium tracking-wide text-faint uppercase">Shared with {companyName} while you are clocked in</p>
        <ul className="space-y-2.5">
          {shared.map((s) => (
            <li key={s} className="flex gap-2.5 text-sm text-fg">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 mb-2 text-xs font-medium tracking-wide text-faint uppercase">Never collected</p>
        <ul className="space-y-2">
          {never.map((s) => (
            <li key={s} className="flex gap-2.5 text-sm text-muted">
              <X className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted">Nothing is recorded when you are clocked out. You can see everything recorded about you, screenshots included, in your own dashboard at any time.</p>
      <label htmlFor="consent" className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors hover:border-primary/50">
        <Checkbox id="consent" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 shrink-0" />
        <span className="text-sm text-fg">I understand and agree that this information is shared with {companyName} while I am clocked in.</span>
      </label>
      <Button
        className="w-full"
        disabled={!agree}
        loading={busy}
        onClick={() =>
          start(async () => {
            const r = await giveConsent({ company });
            if (r.ok) {
              router.replace(next);
              router.refresh();
            } else toast.error(r.error);
          })
        }
      >
        Agree and continue
      </Button>
    </div>
  );
}
