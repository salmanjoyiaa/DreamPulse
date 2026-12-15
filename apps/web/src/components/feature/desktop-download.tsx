import { headers } from "next/headers";
import Link from "next/link";
import { Apple, Download, Monitor, ShieldCheck, Terminal } from "lucide-react";
import { Button, Chip, Panel, PulseMark, cn } from "@dreampulse/ui";
import type { DreamPulseClient } from "@dreampulse/db";
import { PageHeader } from "@/components/page-header";
import { latestDesktopRelease } from "@/lib/desktop-release";
import { fmtDateTime } from "@/lib/labels";

type Os = "windows" | "macos" | "linux";

function osOf(ua: string): Os | null {
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad/i.test(ua)) return "macos";
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return "linux";
  return null;
}

/**
 * Desktop installers, for signed-in people only. A link set under Platform settings wins; otherwise the
 * newest published release is used. The visitor's own system comes first.
 */
export async function DesktopDownload({ supabase, companySlug, role }: { supabase: DreamPulseClient; companySlug?: string; role: "employee" | "admin" | "platform" }) {
  const [{ data }, release, h] = await Promise.all([supabase.rpc("download_links"), latestDesktopRelease(), headers()]);
  const set = (data ?? {}) as Record<string, string>;
  const mine = osOf(h.get("user-agent") ?? "");

  const systems = [
    { os: "windows" as const, icon: Monitor, name: "Windows", detail: "Windows 10 and 11, 64-bit", links: [{ label: "Download for Windows", href: set.desktop_windows_url || release?.windows }] },
    {
      os: "macos" as const,
      icon: Apple,
      name: "macOS",
      detail: "macOS 12 or later",
      links: set.desktop_macos_url
        ? [{ label: "Download for macOS", href: set.desktop_macos_url }]
        : [
            { label: "Apple silicon", href: release?.macArm },
            { label: "Intel", href: release?.macIntel },
          ],
    },
    { os: "linux" as const, icon: Terminal, name: "Linux", detail: "Ubuntu 24.04+, Debian 13+, Fedora 40+", links: [{ label: "Download for Linux", href: set.desktop_linux_url || release?.linux }] },
  ].sort((a, b) => Number(b.os === mine) - Number(a.os === mine));
  const none = systems.every((s) => s.links.every((l) => !l.href));

  const steps = [
    { title: "Install and open DreamPulse", detail: "Run the installer. The app opens when it finishes." },
    {
      title: "Sign in once",
      detail: companySlug ? (
        <>
          Use your email, or <code className="rounded bg-white/[.07] px-1.5 py-0.5 font-mono text-xs text-fg">{companySlug} / your-username</code>. You stay signed in on that computer.
        </>
      ) : (
        "People use the same email and password as on the web, and stay signed in on that computer."
      ),
    },
    { title: "Accept the capture policy", detail: "It lists exactly what the company records." },
    {
      title: role === "admin" ? "Approve the computer" : "An admin approves the computer",
      detail: role === "admin" ? <>Open <Link href="/app/devices" className="text-fg underline underline-offset-4">Devices</Link>. Nothing is sent until you approve it.</> : "Nothing is sent until then. After that, clock in from the app.",
    },
  ];

  return (
    <>
      <PageHeader
        title="Desktop app"
        description={role === "employee" ? "Install it once on your work computer, sign in, then just clock in." : "Employees install it once on their work computer, sign in, then just clock in."}
        actions={release ? <Chip tone="success">Version {release.version}, {fmtDateTime(release.publishedAt, "UTC").split(",")[0]}</Chip> : null}
      />
      {none ? (
        <Panel className="mb-4">
          <div className="flex items-center gap-4">
            <PulseMark size={40} />
            <div>
              <p className="text-sm font-medium text-fg">The installers are not published yet</p>
              <p className="mt-0.5 text-[13px] text-muted">
                {role === "platform" ? (
                  <>
                    Publish a desktop release, or add installer links under{" "}
                    <Link href="/platform/settings/general" className="text-fg underline underline-offset-4">
                      Platform settings
                    </Link>
                    .
                  </>
                ) : (
                  "They will appear here as soon as they are ready. You can clock in from the web until then."
                )}
              </p>
            </div>
          </div>
        </Panel>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {systems.map(({ os, icon: Icon, name, detail, links }) => {
          const ready = links.filter((l) => l.href);
          return (
            <Panel key={os} className={cn(os === mine && "border-primary/35")}>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl border border-white/10 bg-gradient-to-b from-white/[.09] to-white/[.02] text-fg">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                {os === mine ? <Chip tone="primary">This computer</Chip> : null}
              </div>
              <h2 className="mt-4 text-[17px] font-semibold tracking-tight text-fg">{name}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{detail}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {ready.length ? (
                  ready.map((l) => (
                    <Button key={l.label} asChild variant={os === mine ? "primary" : "secondary"} className="flex-1">
                      <a href={l.href} rel="noreferrer">
                        <Download /> {l.label}
                      </a>
                    </Button>
                  ))
                ) : (
                  <Button disabled variant="secondary" className="w-full">
                    Not available yet
                  </Button>
                )}
              </div>
            </Panel>
          );
        })}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.75fr_1fr]">
        <Panel title="From download to clocked in">
          <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-3.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[.07] text-xs font-medium text-fg tabular">{i + 1}</span>
                <span>
                  <span className="block text-[13.5px] font-medium text-fg">{s.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{s.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Visible by design" action={<ShieldCheck className="size-4 text-success" aria-hidden="true" />}>
          <p className="text-[13.5px] leading-relaxed text-muted">The app always shows when it is tracking. It never records keystrokes, audio or the camera, and it skips private windows. Window titles stay on the computer.</p>
        </Panel>
      </div>
    </>
  );
}
