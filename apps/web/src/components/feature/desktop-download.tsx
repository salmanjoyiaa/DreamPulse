import { Apple, Download, Monitor, ShieldCheck, Terminal } from "lucide-react";
import { Button, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { DESKTOP_RELEASES_URL } from "@/lib/public-env";
import type { DreamPulseClient } from "@dreampulse/db";

const PLATFORMS = [
  { key: "desktop_windows_url", icon: Monitor, name: "Windows", detail: "Windows 10 and 11, 64-bit", file: "Installer (.exe or .msi)" },
  { key: "desktop_macos_url", icon: Apple, name: "macOS", detail: "macOS 12 or later, Apple silicon and Intel", file: "Disk image (.dmg)" },
  { key: "desktop_linux_url", icon: Terminal, name: "Linux", detail: "Ubuntu 22.04+, Debian 12+, Fedora 39+", file: "AppImage or .deb" },
] as const;

/** Desktop installers: signed-in members only. Links come from Platform → Settings, else the latest release. */
export async function DesktopDownload({ supabase, companySlug, admin }: { supabase: DreamPulseClient; companySlug: string; admin: boolean }) {
  const { data } = await supabase.rpc("download_links");
  const links = (data ?? {}) as Record<string, string>;
  return (
    <>
      <PageHeader title="Desktop app" description="Install the tracker on each work computer. It shows when it is tracking and keeps working offline." />
      <div className="grid gap-5 md:grid-cols-3">
        {PLATFORMS.map(({ key, icon: Icon, name, detail, file }) => (
          <Panel key={key} className="flex flex-col">
            <Icon className="size-7 text-primary" aria-hidden="true" />
            <h2 className="mt-5 text-lg font-medium text-fg">{name}</h2>
            <p className="mt-1 text-sm text-muted">{detail}</p>
            <p className="mt-3 text-xs text-faint">{file}</p>
            <Button asChild className="mt-6">
              <a href={links[key] || DESKTOP_RELEASES_URL} target="_blank" rel="noreferrer">
                <Download /> Download for {name}
              </a>
            </Button>
          </Panel>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Sign in on the desktop">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>Open DreamPulse after installing it.</li>
            <li>
              Sign in with your email, or with <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-fg">{companySlug} / your-username</code>.
            </li>
            <li>Read and accept the capture policy.</li>
            <li>{admin ? "Approve the computer under Devices. It sends nothing until then." : "Your admin approves the computer. It sends nothing until then."}</li>
          </ol>
        </Panel>
        <Panel title="Visible by design">
          <p className="flex gap-3 text-sm text-muted">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            The app shows a tracking indicator, never records keystrokes, audio or the camera, and skips private windows. Window titles stay on the computer.
          </p>
        </Panel>
      </div>
    </>
  );
}
