import type { Metadata } from "next";
import { Chip, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PRIVACY_LABEL, fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Privacy requests" };

export default async function PlatformPrivacy() {
  await requirePlatform("/platform/privacy");
  const db = adminClient();
  const [{ data }, { data: companies }] = await Promise.all([
    db.from("privacy_requests").select("id, company_id, kind, status, created_at, handled_at").order("created_at", { ascending: false }).limit(100),
    db.from("companies").select("id, name"),
  ]);
  const nameOf = new Map((companies ?? []).map((c) => [c.id, c.name]));
  const overdue = (data ?? []).filter((r) => r.status === "pending" && Date.parse(r.created_at) < Date.now() - 30 * 86400_000);
  return (
    <>
      <PageHeader title="Privacy requests" description="Employees’ requests across all companies. Each company answers its own; this view tracks the 30-day deadline. Request text stays with the company." />
      {overdue.length ? <p className="mb-5 rounded-[12px] border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-fg">{overdue.length} request{overdue.length === 1 ? " is" : "s are"} past the 30-day deadline. Contact the company owner.</p> : null}
      <Panel bodyClassName="-m-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Company</th>
              <th scope="col" className="px-3 py-3 font-normal">Request</th>
              <th scope="col" className="px-3 py-3 font-normal">Received</th>
              <th scope="col" className="px-3 py-3 font-normal">Days open</th>
              <th scope="col" className="px-5 py-3 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((r) => {
              const days = Math.floor(((r.handled_at ? Date.parse(r.handled_at) : Date.now()) - Date.parse(r.created_at)) / 86400_000);
              return (
                <tr key={r.id} className="border-b border-border/70 last:border-0">
                  <td className="px-5 py-2.5 text-fg">{nameOf.get(r.company_id) ?? "—"}</td>
                  <td className="px-3 py-2.5 text-muted">{PRIVACY_LABEL[r.kind] ?? r.kind}</td>
                  <td className="px-3 py-2.5 text-muted">{fmtDateTime(r.created_at, "UTC")}</td>
                  <td className={`px-3 py-2.5 tabular ${r.status === "pending" && days > 25 ? "text-danger" : "text-muted"}`}>{days}</td>
                  <td className="px-5 py-2.5">
                    <Chip tone={STATUS_TONE[r.status] ?? "neutral"}>{title(r.status)}</Chip>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
