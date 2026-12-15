import type { Metadata } from "next";
import Link from "next/link";
import { ago, hm, hhmm } from "@dreampulse/core";
import { Avatar, Chip, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";
import { MiniPulse } from "@/components/admin/mini-pulse";
import { SegmentedLinks } from "@/components/segmented-links";
import { LIVE_TONE, loadCompanyToday } from "@/lib/data/admin";
import { LIVE_LABEL } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Live board" };

const FILTERS = ["all", "working", "on_break", "auto_break", "not_started", "on_leave", "offline"] as const;

export default async function LivePage({ searchParams }: { searchParams: Promise<{ status?: string; dept?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/live");
  const sp = await searchParams;
  const d = await loadCompanyToday(supabase, company);
  const filter = (FILTERS as readonly string[]).includes(sp.status ?? "") ? sp.status! : "all";
  const dept = sp.dept ?? "";
  const rows = d.roster
    .filter((r) => filter === "all" || (r.live?.status ?? "not_started") === filter)
    .filter((r) => !dept || r.department === dept)
    .sort((a, b) => a.name.localeCompare(b.name));
  const qs = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(filter !== "all" ? { status: filter } : {}), ...(dept ? { dept } : {}), ...o });
    for (const [k, v] of [...p.entries()]) if (!v || v === "all") p.delete(k);
    return `/app/live${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Live board" description={<span className="flex flex-wrap items-center gap-2">Everyone’s day so far <RealtimeRefresh companyId={company.company_id} /></span>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedLinks
          label="Filter by status"
          active={filter}
          className="overflow-x-auto"
          items={FILTERS.map((f) => ({ value: f, label: f === "all" ? "All" : (LIVE_LABEL[f] ?? f), href: qs({ status: f }), count: f === "all" ? d.roster.length : d.counts[f] }))}
        />
        <div className="flex flex-wrap gap-2">
          {d.departments.map((x) => (
            <Link key={x.name} href={qs({ dept: dept === x.name ? "" : x.name })} className={`rounded-full border px-3 py-1.5 text-xs ${dept === x.name ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg"}`}>
              {x.name}
            </Link>
          ))}
        </div>
      </div>
      <Panel bodyClassName="-m-6 overflow-x-auto">
        <table className="w-full min-w-[1080px] text-sm">
          <caption className="sr-only">Live status of {rows.length} people</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-6 py-3.5 font-normal">Person</th>
              <th scope="col" className="px-3 py-3.5 font-normal">Status</th>
              <th scope="col" className="px-3 py-3.5 font-normal">Today</th>
              <th scope="col" className="px-3 py-3.5 font-normal">In</th>
              <th scope="col" className="px-3 py-3.5 text-right font-normal">Worked</th>
              <th scope="col" className="px-3 py-3.5 font-normal">Project</th>
              <th scope="col" className="px-3 py-3.5 font-normal">Device</th>
              <th scope="col" className="px-6 py-3.5 font-normal">Sync</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const s = r.live?.status ?? "not_started";
              const hb = r.device?.last ? d.now - Date.parse(r.device.last) : null;
              const active = ["working", "on_break", "auto_break", "idle"].includes(s);
              const sync = hb === null ? { t: "neutral" as const, l: "—" } : hb < 2 * 60_000 ? { t: "success" as const, l: `Healthy · ${ago(Date.parse(r.device!.last!), d.now)}` } : active ? { t: "warning" as const, l: `Stale ${Math.round(hb / 60_000)}m` } : { t: "neutral" as const, l: `Offline · ${ago(Date.parse(r.device!.last!), d.now)}` };
              return (
                <tr key={r.user_id} className="border-b border-border/70 last:border-0">
                  <td className="px-6 py-3">
                    <Link href={`/app/people/${r.user_id}`} className="group flex items-center gap-3">
                      <Avatar name={r.name} src={r.avatar} size={32} presence={LIVE_TONE[s]} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-fg group-hover:text-primary">{r.name}</span>
                        <span className="block truncate text-xs text-muted">{r.department ?? r.title}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <Chip tone={STATUS_TONE[s] ?? "neutral"}>{LIVE_LABEL[s] ?? s}</Chip>
                    {r.live?.since && active ? <span className="ml-2 text-xs text-muted">{ago(Date.parse(r.live.since), d.now)}</span> : null}
                  </td>
                  <td className="px-3 py-3">
                    <MiniPulse segments={r.segments} windowStart={d.windowStart} windowEnd={d.windowEnd} now={d.now} width={240} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-muted tabular">
                    {r.firstIn ? hhmm(r.firstIn, d.tz) : "—"}
                    {r.late ? <span className="ml-1.5 text-xs text-danger">+{r.late}m</span> : null}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap text-fg tabular">{hm(r.work)}</td>
                  <td className="max-w-[170px] truncate px-3 py-3 text-muted">{r.project ?? (s === "working" ? <span className="text-accent">Unassigned</span> : "—")}</td>
                  <td className="max-w-[150px] truncate px-3 py-3 text-muted">{r.device?.name ?? "—"}</td>
                  <td className="px-6 py-3 whitespace-nowrap">
                    <Chip tone={sync.t} dot={sync.t !== "neutral"}>{sync.l}</Chip>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-sm text-muted">
                  No one matches these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
