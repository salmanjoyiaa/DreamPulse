"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button, Field, Input, Textarea, toast } from "@dreampulse/ui";
import { savePlatformSettings } from "@/lib/actions/platform";

type Values = { contact_email: string; sales_note: string; desktop_windows_url: string; desktop_macos_url: string; desktop_linux_url: string };

export function SettingsForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  return (
    <form
      noValidate
      className="grid max-w-2xl gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await savePlatformSettings(v);
          setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
          if (r.ok) {
            toast.success(r.message ?? "Saved");
            router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      <fieldset className="grid gap-5">
        <legend className="mb-1 text-sm font-medium text-fg">Website</legend>
        <Field label="Sales contact email" htmlFor="contact_email" hint="Shown on Pricing (“Contact us for pricing”) and in the site footer." error={errors.contact_email}>
          <Input id="contact_email" type="email" autoComplete="off" value={v.contact_email} onChange={set("contact_email")} placeholder="sales@yourcompany.com" />
        </Field>
        <Field label="Sales note" htmlFor="sales_note" hint="One or two sentences under “Talk to sales”." error={errors.sales_note}>
          <Textarea id="sales_note" rows={2} maxLength={300} value={v.sales_note} onChange={set("sales_note")} />
        </Field>
      </fieldset>
      <fieldset className="grid gap-5">
        <legend className="mb-1 text-sm font-medium text-fg">Desktop installers</legend>
        <p className="-mt-3 text-sm text-muted">Shown only to signed-in admins and employees. Leave empty to use the latest GitHub release.</p>
        <Field label="Windows" htmlFor="desktop_windows_url" error={errors.desktop_windows_url}>
          <Input id="desktop_windows_url" type="url" value={v.desktop_windows_url} onChange={set("desktop_windows_url")} placeholder="https://…/DreamPulse_x64-setup.exe" />
        </Field>
        <Field label="macOS" htmlFor="desktop_macos_url" error={errors.desktop_macos_url}>
          <Input id="desktop_macos_url" type="url" value={v.desktop_macos_url} onChange={set("desktop_macos_url")} placeholder="https://…/DreamPulse_universal.dmg" />
        </Field>
        <Field label="Linux" htmlFor="desktop_linux_url" error={errors.desktop_linux_url}>
          <Input id="desktop_linux_url" type="url" value={v.desktop_linux_url} onChange={set("desktop_linux_url")} placeholder="https://…/DreamPulse_amd64.AppImage" />
        </Field>
      </fieldset>
      <div>
        <Button type="submit" loading={pending}>
          <Save /> Save settings
        </Button>
      </div>
    </form>
  );
}
