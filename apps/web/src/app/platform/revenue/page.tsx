import type { Metadata } from "next";
import { PLANS } from "@dreampulse/config";
import { Panel, StatCard } from "@dreampulse/ui";
import { AreaTrend } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { money } from "@/lib/data/platform";
import { requirePlatform } from "@/lib/session";

export const metadata: Metadata = { title: "Revenue" };

export default async function RevenuePage() {
  const { supabase } = await requirePlatform("/platform/revenue");
  const [{ data: series }, { data: companies }] = await Promise.all([supabase.rpc("platform_series", { p_months: 12 }), supabase.rpc("platform_companies")]);
  const s = series ?? [];
  const live = (companies ?? []).filter((c) => c.status === "active");
  const mrr = live.reduce((a, c) => a + Number(c.mrr_cents), 0);
  const first = Number(s[0]?.mrr_cents ?? 0);
  const seats = live.reduce((a, c) => a + Number(c.seats_used), 0);
  const label = (m: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(m));
  return (
    <>
      <PageHeader title="Revenue" description="Recurring revenue from seats on active companies." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="MRR" value={money(mrr)} tone="up" note={first ? `${(((mrr - first) / first) * 100).toFixed(0)}% over 12 months` : undefined} />
        <StatCard label="ARR" value={money(mrr * 12)} />
        <StatCard label="Average per company" value={money(live.length ? mrr / live.length : 0)} note={`${live.length} companies`} />
        <StatCard label="Average per seat" value={`$${seats ? (mrr / 100 / seats).toFixed(2) : "0"}`} note={`${seats.toLocaleString()} seats`} />
      </div>
      <Panel title="MRR, last 12 months" className="mt-5">
        <AreaTrend data={s.map((x) => ({ month: label(x.month), mrr: Math.round(Number(x.mrr_cents) / 100) }))} x="month" y="mrr" yName="MRR" prefix="$" height={300} ariaLabel="Monthly recurring revenue" />
      </Panel>
      <Panel title="Revenue by company" className="mt-5" bodyClassName="-mx-6 -mb-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-6 py-3 font-normal">Company</th>
              <th scope="col" className="px-3 py-3 font-normal">Plan</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Seats</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">MRR</th>
              <th scope="col" className="px-6 py-3 text-right font-normal">Share</th>
            </tr>
          </thead>
          <tbody>
            {[...live].sort((a, b) => Number(b.mrr_cents) - Number(a.mrr_cents)).map((c) => (
              <tr key={c.id} className="border-b border-border/70 last:border-0">
                <td className="px-6 py-2.5 text-fg">{c.name}</td>
                <td className="px-3 py-2.5 text-muted">{PLANS[c.plan_id as keyof typeof PLANS]?.name}</td>
                <td className="px-3 py-2.5 text-right text-muted tabular">{c.seat_limit}</td>
                <td className="px-3 py-2.5 text-right text-fg tabular">{money(Number(c.mrr_cents))}</td>
                <td className="px-6 py-2.5 text-right text-muted tabular">{mrr ? ((Number(c.mrr_cents) / mrr) * 100).toFixed(1) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
