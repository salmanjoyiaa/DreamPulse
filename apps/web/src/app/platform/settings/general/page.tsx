import type { Metadata } from "next";
import { Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { requirePlatform } from "@/lib/session";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Platform settings" };

export default async function PlatformSettingsPage() {
  const { supabase } = await requirePlatform("/platform/settings/general");
  const { data } = await supabase.from("platform_settings").select("key, value");
  const values = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, string>;
  return (
    <>
      <PageHeader title="Platform settings" description="Contact details shown on the website, and where the desktop installers are downloaded from." />
      <Panel>
        <SettingsForm
          initial={{
            contact_email: values.contact_email ?? "",
            sales_note: values.sales_note ?? "",
            desktop_windows_url: values.desktop_windows_url ?? "",
            desktop_macos_url: values.desktop_macos_url ?? "",
            desktop_linux_url: values.desktop_linux_url ?? "",
          }}
        />
      </Panel>
    </>
  );
}
