import type { Metadata } from "next";
import { Activity, Info } from "lucide-react";
import { addDays, hm, localDate } from "@dreampulse/core";
import { EmptyState, Panel } from "@dreampulse/ui";
import { Heatmap } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { BrandIcon, appLabel } from "@/components/brand-icon";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { requireArea } from "@/lib/session";
import { PersonFilter } from "../captures/captures-client";
import { CategoryPicker } from "./activity-client";

export const metadata: Metadata = { title: "Activity" };
type Item = { name: string; seconds: number; people: number; category: "work" | "neutral" | "unclassified" };
const CAT_COLOR = { work: "#34C08A", neutral: "#F2A23A", unclassified: "#6f6863" } as const;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ range?: string; user?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/activity");
  const sp = await searchParams;
  const C = company.company_id;
  const range = sp.range === "30" ? 30 : sp.range === "1" ? 1 : 7;
  const user = sp.user && /^[0-9a-f-]{36}$/.test(sp.user) ? sp.user : "";
  const today = localDate(Date.now(), company.timezone);
  const from = addDays(today, -(range - 1));
  const [members, summary, policy] = await Promise.all([
    loadMembers(supabase, C, { tracked: true }),
    supabase.rpc("activity_summary", { p_company: C, p_from: from, p_to: today, p_user: user || undefined }),
    supabase.from("capture_policies").select("track_apps, track_websites").eq("company_id", C).eq("status", "active").maybeSingle(),
  ]);
  const data = (summary.data ?? { apps: [], sites: [], heatmap: [] }) as { apps: Item[]; sites: Item[]; heatmap: { dow: number; hour: number; seconds: number }[] };
  const total = data.apps.reduce((s, a) => s + Number(a.seconds), 0);
  const byCat = (cat: Item["category"]) => data.apps.filter((a) => a.category === cat).reduce((s, a) => s + Number(a.seconds), 0);
  const hours = Array.from({ length: 15 }, (_, i) => i + 6);
  const heat = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, dow) => ({
    label,
    values: hours.map((h) => Math.round((data.heatmap.find((x) => x.dow === dow && x.hour === h)?.seconds ?? 0) / 60)),
  }));
  const qs = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(range !== 7 ? { range: String(range) } : {}), ...(user ? { user } : {}), ...o });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/app/activity${p.size ? `?${p}` : ""}`;
  };


  return (
    <>
      <PageHeader title="Activity" description="Which apps and sites time was spent in. Names and domains only, never contents." actions={<PersonFilter value={user} options={members.map((m) => ({ value: m.user_id, label: m.name }))} />} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentedLinks label="Period" active={String(range)} items={[{ value: "1", label: "Today", href: qs({ range: "1" }) }, { value: "7", label: "7 days", href: qs({ range: "" }) }, { value: "30", label: "30 days", href: qs({ range: "30" }) }]} />
        <p className="flex items-center gap-2 text-xs text-muted">
          <Info className="size-3.5" aria-hidden="true" />
          A signal for planning, not a score. Categories are yours to set.
        </p>
      </div>
      {total === 0 ? (
        <Panel>
          <EmptyState icon={<Activity />} title="No activity yet" description={policy.data && !policy.data.track_apps ? "App tracking is off in the active policy." : "Activity appears once people work with the desktop app."} />
        </Panel>
      ) : (
        <>
          <Panel title="Time by category" subtitle={`${hm(total)} recorded`}>
            {(() => {
              const cats = (["work", "neutral", "unclassified"] as const).map((c) => ({ c, v: byCat(c) }));
              return (
                <>
                  <div className="flex h-3 overflow-hidden rounded-full bg-white/[.05]" role="img" aria-label={cats.map((x) => `${x.c} ${Math.round((x.v / total) * 100)}%`).join(", ")}>
                    {cats.map((x) => (
                      <span key={x.c} style={{ width: `${(x.v / total) * 100}%`, background: CAT_COLOR[x.c] }} />
                    ))}
                  </div>
                  <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                    {cats.map((x) => (
                      <li key={x.c} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: CAT_COLOR[x.c] }} aria-hidden="true" />
                        <span className="text-muted capitalize">{x.c}</span>
                        <span className="text-fg tabular">{hm(x.v, { short: true })}</span>
                        <span className="text-faint tabular">{Math.round((x.v / total) * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                </>
              );
            })()}
          </Panel>
          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <Panel title="Apps" subtitle={`${data.apps.length} apps`}>
              <ActivityList items={data.apps} kind="app" companyId={C} />
            </Panel>
            <Panel title="Websites" subtitle={policy.data?.track_websites === false ? "Website tracking is off" : `${data.sites.length} domains`}>
              <ActivityList items={data.sites} kind="site" companyId={C} />
            </Panel>
          </div>
          <Panel title="When work happens" subtitle="Minutes of app activity by weekday and hour" className="mt-5" bodyClassName="overflow-x-auto">
            <Heatmap rows={heat} hours={hours} ariaLabel="Activity by weekday and hour" />
          </Panel>
        </>
      )}
    </>
  );
}

function ActivityList({ items, kind, companyId }: { items: Item[]; kind: "app" | "site"; companyId: string }) {
  const max = Math.max(1, ...items.map((i) => Number(i.seconds)));
  return items.length === 0 ? (
    <p className="text-sm text-muted">Nothing recorded in this period.</p>
  ) : (
    <ul className="space-y-3.5">
      {items.slice(0, 12).map((i) => (
        <li key={i.name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <BrandIcon name={i.name} size={26} />
            <span className="truncate text-sm text-fg">{kind === "app" ? appLabel(i.name) : i.name}</span>
          </span>
          <span className="text-sm text-fg tabular">{hm(Number(i.seconds), { short: true })}</span>
          <CategoryPicker companyId={companyId} kind={kind} name={i.name} value={i.category} />
          <span className="col-span-3 ml-[36px] h-1.5 overflow-hidden rounded-full bg-white/[.05]">
            <span className="block h-full rounded-full" style={{ width: `${(Number(i.seconds) / max) * 100}%`, background: CAT_COLOR[i.category] }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
