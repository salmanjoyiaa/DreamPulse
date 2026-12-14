import type { Metadata } from "next";
import Link from "next/link";
import { Download, Laptop } from "lucide-react";
import { ago } from "@dreampulse/core";
import { Button, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Policy & devices" };

export default async function MyDevicesPage() {
  const { session, supabase, company } = await requireArea("me", "/me/devices");
  const { data: devices } = await supabase.from("devices").select("*").eq("company_id", company.company_id).eq("user_id", session.user_id).order("enrolled_at", { ascending: false });
  const now = Date.now();
  return (
    <>
      <PageHeader
        title="Policy & devices"
        description="Computers that track time for you. Only enrolled, approved devices can send data."
        actions={
          <Button asChild>
            <Link href="/me/download">
              <Download /> Get the desktop app
            </Link>
          </Button>
        }
      />
      <Panel title="My devices">
        {(devices ?? []).length === 0 ? (
          <EmptyState icon={<Laptop />} title="No devices yet" description="Install the desktop app and sign in. Your admin approves the device before it tracks." />
        ) : (
          <ul className="divide-y divide-border">
            {(devices ?? []).map((d) => {
              const fresh = d.last_heartbeat_at && now - Date.parse(d.last_heartbeat_at) < 5 * 60_000;
              const tone = d.status === "revoked" ? "danger" : d.status === "pending" ? "violet" : fresh ? "success" : "neutral";
              const label = d.status === "revoked" ? "Revoked" : d.status === "pending" ? "Waiting for approval" : fresh ? "Online" : "Offline";
              return (
                <li key={d.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-[10px] border border-border bg-surface-2 text-muted">
                      <Laptop className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-fg">{d.name}</p>
                      <p className="text-xs text-muted">
                        {d.os} {d.os_version} · app {d.app_version ?? "—"} · {d.ownership === "company" ? "Company device" : "Personal device"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span>{d.last_heartbeat_at ? `Last seen ${ago(Date.parse(d.last_heartbeat_at), now)}` : `Enrolled ${fmtDateTime(d.enrolled_at, company.timezone)}`}</span>
                    <Chip tone={tone}>{label}</Chip>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
