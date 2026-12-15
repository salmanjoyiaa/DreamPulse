import type { Metadata } from "next";
import { Laptop } from "lucide-react";
import { ago } from "@dreampulse/core";
import { Avatar, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { fmtDateTime, title, osLabel } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { DeviceActions } from "./devices-client";

export const metadata: Metadata = { title: "Devices" };

export default async function DevicesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/devices");
  const C = company.company_id;
  const sp = await searchParams;
  const [members, devices] = await Promise.all([loadMembers(supabase, C, { includeInactive: true }), supabase.from("devices").select("*").eq("company_id", C).order("enrolled_at", { ascending: false })]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const all = devices.data ?? [];
  const count = (s: string) => all.filter((d) => d.status === s).length;
  const status = ["pending", "active", "revoked"].includes(sp.status ?? "") ? sp.status! : count("pending") ? "pending" : "active";
  const list = all.filter((d) => d.status === status);
  const now = Date.now();

  return (
    <>
      <PageHeader title="Devices" description="Computers running the DreamPulse desktop app. New devices wait for your approval before they send anything." />
      <SegmentedLinks
        label="Device status"
        active={status}
        className="mb-5"
        items={[
          { value: "pending", label: "Waiting", href: "/app/devices?status=pending", count: count("pending") },
          { value: "active", label: "Approved", href: "/app/devices?status=active", count: count("active") },
          { value: "revoked", label: "Revoked", href: "/app/devices?status=revoked", count: count("revoked") },
        ]}
      />
      <Panel bodyClassName="-m-5 overflow-x-auto">
        {list.length === 0 ? (
          <EmptyState icon={<Laptop />} title={status === "pending" ? "No devices waiting" : "No devices here"} description={status === "pending" ? "When someone signs in to the desktop app on a new computer, it appears here." : undefined} />
        ) : (
          <table className="w-full min-w-[860px] text-sm">
            <caption className="sr-only">{title(status)} devices</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3.5 font-normal">Device</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Person</th>
                <th scope="col" className="px-3 py-3.5 font-normal">System</th>
                <th scope="col" className="px-3 py-3.5 font-normal">App</th>
                <th scope="col" className="px-3 py-3.5 font-normal">{status === "pending" ? "Enrolled" : "Last seen"}</th>
                <th scope="col" className="px-5 py-3.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => {
                const seen = d.last_heartbeat_at ? now - Date.parse(d.last_heartbeat_at) : null;
                return (
                  <tr key={d.id} className="border-b border-border/70 last:border-0">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-surface-2 text-muted">
                          <Laptop className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-fg">{d.name}</p>
                          <p className="font-mono text-[11px] text-faint">{d.fingerprint.slice(0, 12)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="flex items-center gap-2 text-fg">
                        <Avatar name={nameOf.get(d.user_id) ?? "?"} size={24} />
                        {nameOf.get(d.user_id) ?? "Former member"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-muted">
                      {osLabel(d.os)} {d.os_version ?? ""} · {d.ownership === "company" ? "Company" : "Personal"}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-muted">{d.app_version ?? "—"}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      {status === "pending" ? (
                        <span className="text-muted">{fmtDateTime(d.enrolled_at, company.timezone)}</span>
                      ) : seen === null ? (
                        <span className="text-muted">Never</span>
                      ) : (
                        <Chip tone={status !== "active" ? "neutral" : seen < 5 * 60_000 ? "success" : seen < 24 * 3600_000 ? "neutral" : "warning"}>{ago(Date.parse(d.last_heartbeat_at!), now)}</Chip>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <DeviceActions id={d.id} name={d.name} status={d.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
