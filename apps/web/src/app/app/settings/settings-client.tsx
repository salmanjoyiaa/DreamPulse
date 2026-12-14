"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Select, Switch, toast } from "@dreampulse/ui";
import { saveCompanySettings } from "@/lib/actions/org";

export function SettingsForm({ companyId, isOwner, zones, initial }: { companyId: string; isOwner: boolean; zones: string[]; initial: { name: string; timezone: string; require_mfa: boolean } }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveCompanySettings({ company: companyId, ...v });
          if (r.ok) {
            toast.success(r.message ?? "Saved");
            router.refresh();
          } else toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error);
        });
      }}
    >
      <Field label="Company name" htmlFor="co-name">
        <Input id="co-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required minLength={2} maxLength={120} />
      </Field>
      <Field label="Time zone" htmlFor="co-tz" hint="Days, shifts and reports follow this time zone. Changing it does not move past entries.">
        <Select id="co-tz" value={v.timezone} onValueChange={(tz) => setV({ ...v, timezone: tz })} options={zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))} />
      </Field>
      <div className="flex items-start justify-between gap-4 rounded-[12px] border border-border px-4 py-3.5">
        <label htmlFor="co-mfa" className="cursor-pointer">
          <span className="block text-sm text-fg">Require two-step verification for admins</span>
          <span className="mt-0.5 block text-xs text-muted">{isOwner ? "Admins set up an authenticator app at their next sign-in." : "Only the owner can turn this off."}</span>
        </label>
        <Switch id="co-mfa" checked={v.require_mfa} onCheckedChange={(b) => setV({ ...v, require_mfa: b })} disabled={!isOwner && initial.require_mfa} />
      </div>
      <div className="flex justify-end border-t border-border pt-5">
        <Button type="submit" loading={pending} disabled={!dirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
