import type { Metadata } from "next";
import Link from "next/link";
import { Panel, Progress, StatCard } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { bytes } from "@/lib/data/platform";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Storage & usage" };

export default async function StoragePage() {
  const { supabase } = await requirePlatform("/platform/storage");
  const [{ data: companies }, { data: storage }, { data: limits }] = await Promise.all([
    supabase.rpc("platform_companies"),
    supabase.rpc("platform_storage"),
    adminClient().from("companies").select("id, storage_limit_gb"),
  ]);
  const limitOf = new Map((limits ?? []).map((l) => [l.id, l.storage_limit_gb * 1024 ** 3]));
  const byId = new Map((companies ?? []).map((c) => [c.id, c]));
  const rows = (storage ?? []).map((s) => ({ ...s, company: byId.get(s.company_id) })).filter((r) => r.company).sort((a, b) => Number(b.bytes) - Number(a.bytes));
  const total = rows.reduce((a, r) => a + Number(r.bytes), 0);
  const objects = rows.reduce((a, r) => a + Number(r.objects), 0);
  const seats = (companies ?? []).reduce((a, c) => a + Number(c.seats_used), 0);
  return (
    <>
      <PageHeader title="Storage & usage" description="Capture images in private storage. Every capture is deleted after its company’s retention period (7 days at most)." />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Stored" value={bytes(total)} note={`${objects.toLocaleString()} captures`} />
        <StatCard label="Per seat" value={seats ? bytes(total / seats) : "—"} note={`${seats.toLocaleString()} seats`} />
        <StatCard label="Average capture" value={objects ? bytes(total / objects) : "—"} note="WebP, downscaled on device" />
      </div>
      <Panel title="By company" className="mt-5" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Company</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Captures</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Size</th>
              <th scope="col" className="w-72 px-5 py-3 font-normal">Of plan limit</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.company_id} className="border-b border-border/70 last:border-0">
                <td className="px-5 py-3">
                  <Link href={`/platform/companies/${r.company_id}`} className="text-fg hover:text-primary">
                    {r.company!.name}
                  </Link>
                </td>
                <td className="px-3 py-3 text-right text-muted tabular">{Number(r.objects).toLocaleString()}</td>
                <td className="px-3 py-3 text-right text-fg tabular">{bytes(Number(r.bytes))}</td>
                <td className="px-5 py-3">
                  <Progress value={Number(r.bytes)} max={limitOf.get(r.company_id) || 1} label={`${r.company!.name} storage`} />
                  <span className="mt-1 block text-xs text-muted">{bytes(limitOf.get(r.company_id) ?? 0)} limit</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
