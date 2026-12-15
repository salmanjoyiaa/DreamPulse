import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CircleDollarSign, Eye, Laptop, Plus, ShieldCheck, Trash2, Users, Activity as Pulse } from "lucide-react";
import { PLANS } from "@dreampulse/config";
import { Avatar, Button, Chip, Panel, Progress, Sparkline, StatCard, STATUS_TONE } from "@dreampulse/ui";
import { AreaTrend, Donut } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { COMPONENT_LABEL, bytes, healthSummary, money } from "@/lib/data/platform";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Platform overview" };
const PLAN_COLOR = { enterprise: "#F0643A", pro: "#3B8FD9", basic: "#C98A1E" } as const;

export default async function PlatformOverview() {
  const { supabase } = await requirePlatform("/platform");
  const db = adminClient();
  const [companies, series, storage, health, audit, prov] = await Promise.all([
    supabase.rpc("platform_companies"),
    supabase.rpc("platform_series", { p_months: 12 }),
    supabase.rpc("platform_storage"),
    healthSummary(),
    db.from("audit_log").select("id, action, actor_label, created_at, company_id, reason").in("action", ["policy.approve", "policy.reject", "company.create", "capture.view", "retention.run", "seed.load", "seed.delete", "company.suspended"]).order("created_at", { ascending: false }).limit(5),
    db.from("provisioning_requests").select("*").eq("status", "pending").order("created_at").limit(4),
  ]);
  const cos = companies.data ?? [];
  const live = cos.filter((c) => c.status === "active");
  const s = series.data ?? [];
  const mrr = live.reduce((a, c) => a + Number(c.mrr_cents), 0);
  const prevMrr = Number(s.at(-2)?.mrr_cents ?? 0);
  const seats = live.reduce((a, c) => a + Number(c.seats_used), 0);
  const enrolled = cos.reduce((a, c) => a + Number(c.devices_enrolled), 0);
  const online = cos.reduce((a, c) => a + Number(c.devices_online), 0);
  const nameOf = new Map(cos.map((c) => [c.id, c.name]));
  const byPlan = (["enterprise", "pro", "basic"] as const).map((p) => ({ p, n: live.filter((c) => c.plan_id === p).length, cents: live.filter((c) => c.plan_id === p).reduce((a, c) => a + Number(c.mrr_cents), 0) }));
  const store = (storage.data ?? []).map((r) => ({ ...r, name: nameOf.get(r.company_id) ?? "Unknown" })).sort((a, b) => Number(b.bytes) - Number(a.bytes));
  const storeMax = Math.max(1, ...store.map((r) => Number(r.bytes)));
  const issues = health.filter((h) => h.status !== "healthy");
  const monthLabel = (m: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(m));
  const icon = (a: string) => (a.startsWith("policy") ? <ShieldCheck /> : a.startsWith("company") ? <Plus /> : a.startsWith("capture") ? <Eye /> : <Trash2 />);
  const ledger = (a: string) =>
    ({ "policy.approve": "Capture policy approved", "policy.reject": "Capture policy sent back", "company.create": "Company provisioned", "capture.view": "Capture viewed, reason logged", "retention.run": "Expired captures deleted", "seed.load": "Demo data loaded", "seed.delete": "Demo data deleted", "company.suspended": "Company suspended" })[a] ?? a;

  return (
    <>
      <PageHeader
        title="Platform overview"
        description={`${live.length} companies · ${issues.length ? `${issues.length} component${issues.length === 1 ? "" : "s"} degraded` : "all systems operational"}`}
        actions={
          <Button asChild>
            <Link href="/platform/companies?new=1">
              <Plus /> New company
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-5 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Monthly revenue" value={money(mrr)} icon={<CircleDollarSign />} tone={mrr >= prevMrr ? "up" : "down"} note={prevMrr ? `${Math.abs(((mrr - prevMrr) / prevMrr) * 100).toFixed(1)}% on last month` : "First month"} trend={s.map((x) => Number(x.mrr_cents))} />
        <StatCard label="Active companies" value={live.length} icon={<Building2 />} tone="up" note={`${cos.filter((c) => c.created_at >= new Date(Date.now() - 30 * 86400_000).toISOString()).length} in 30 days`} trend={s.map((x) => Number(x.companies))} />
        <StatCard label="Seats" value={seats.toLocaleString()} icon={<Users />} tone="up" note={`of ${live.reduce((a, c) => a + c.seat_limit, 0).toLocaleString()} licensed`} trend={s.map((x) => Number(x.members))} />
        <StatCard label="Devices online" value={online} suffix={`/ ${enrolled}`} icon={<Laptop />} tone={enrolled && online / enrolled < 0.5 ? "warn" : "up"} note={enrolled ? `${Math.round((online / enrolled) * 100)}% of enrolled` : "None enrolled"} trend={s.map((x) => Number(x.devices))} />
        <StatCard label="Health, 30 days" value={`${(100 - (health.reduce((a, h) => a + h.incidents, 0) / Math.max(1, health.length * 720)) * 100).toFixed(2)}%`} icon={<Pulse />} tone={issues.length ? "warn" : "up"} note={issues.length ? `${issues.map((i) => COMPONENT_LABEL[i.component]).join(", ")} degraded` : "No open incidents"} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="Monthly recurring revenue" subtitle={`ARR ${money(mrr * 12)}`} action={<Chip tone="success">Live</Chip>}>
          <AreaTrend data={s.map((x) => ({ month: monthLabel(x.month), mrr: Math.round(Number(x.mrr_cents) / 100) }))} x="month" y="mrr" yName="MRR" prefix="$" height={300} ariaLabel="Monthly recurring revenue, last 12 months" />
        </Panel>
        <Panel title="Revenue by plan" subtitle={(["basic", "pro", "enterprise"] as const).map((p) => `${PLANS[p].name} $${PLANS[p].pricePerSeat}`).join(" · ") + " per seat"}>
          <div className="flex justify-center py-2">
            <Donut
              data={byPlan.map((b) => ({ name: PLANS[b.p].name, value: b.cents, color: PLAN_COLOR[b.p] }))}
              size={210}
              thickness={20}
              ariaLabel="Revenue split by plan"
              center={
                <div className="text-center">
                  <p className="display text-3xl text-fg">{mrr >= 100000 ? `$${(mrr / 100000).toFixed(1)}k` : money(mrr)}</p>
                  <p className="text-xs text-muted">per month</p>
                </div>
              }
            />
          </div>
          <ul className="mt-4 divide-y divide-border">
            {byPlan.map((b) => (
              <li key={b.p} className="flex items-center justify-between py-2.5 text-sm">
                <span className="flex items-center gap-2.5">
                  <span className="size-2.5 rounded-full" style={{ background: PLAN_COLOR[b.p] }} aria-hidden="true" />
                  <span className="text-fg">{PLANS[b.p].name}</span>
                  <span className="text-muted">
                    {b.n} compan{b.n === 1 ? "y" : "ies"}
                  </span>
                </span>
                <span className="text-fg tabular">{money(b.cents)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel
          title="Companies"
          subtitle="Top 7 by seats"
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/platform/companies">View all</Link>
            </Button>
          }
          bodyClassName="-mx-5 -mb-5 overflow-x-auto"
        >
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3 font-normal">Company</th>
                <th scope="col" className="px-3 py-3 font-normal">Plan</th>
                <th scope="col" className="px-3 py-3 font-normal">Seats</th>
                <th scope="col" className="px-3 py-3 font-normal">MRR</th>
                <th scope="col" className="px-5 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {[...cos].sort((a, b) => Number(b.seats_used) - Number(a.seats_used)).slice(0, 7).map((c) => (
                <tr key={c.id} className="border-b border-border/70 last:border-0">
                  <td className="px-5 py-3">
                    <Link href={`/platform/companies/${c.id}`} className="group flex items-center gap-3">
                      <Avatar name={c.name} size={34} />
                      <span className="min-w-0">
                        <span className="block max-w-[170px] truncate text-fg group-hover:text-primary">{c.name}</span>
                        <span className="block text-xs text-muted">{c.slug}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <Chip tone={c.plan_id === "enterprise" ? "primary" : c.plan_id === "pro" ? "warning" : "neutral"}>{PLANS[c.plan_id as keyof typeof PLANS]?.name ?? c.plan_id}</Chip>
                  </td>
                  <td className="w-44 px-3 py-3">
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-fg tabular">{c.seats_used}</span>
                      <span className="text-muted">of {c.seat_limit}</span>
                    </div>
                    <Progress value={Number(c.seats_used)} max={c.seat_limit} label={`${c.name} seats`} />
                  </td>
                  <td className="px-3 py-3 text-fg tabular">{money(Number(c.mrr_cents))}</td>
                  <td className="px-5 py-3">
                    <Chip tone={STATUS_TONE[c.status] ?? "neutral"}>{title(c.status)}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Infrastructure" subtitle="Latest checks">
          <ul className="divide-y divide-border">
            {health.map((h) => (
              <li key={h.component} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm text-fg">{COMPONENT_LABEL[h.component] ?? h.component}</p>
                  <p className="text-xs text-muted">{h.latency !== null ? `${h.latency} ms` : (h.detail ?? "—")}</p>
                </div>
                <span className="flex items-center gap-3">
                  <Sparkline values={h.series} width={84} height={22} />
                  <Chip tone={h.status === "healthy" ? "success" : h.status === "degraded" ? "warning" : "danger"}>{title(h.status)}</Chip>
                </span>
              </li>
            ))}
            {health.length === 0 ? <li className="py-6 text-sm text-muted">No checks recorded yet. The health job runs every five minutes.</li> : null}
          </ul>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Panel title="Storage by company">
          <ul className="space-y-4">
            {store.slice(0, 5).map((r) => (
              <li key={r.company_id}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-fg">{r.name}</span>
                  <span className="text-muted tabular">{bytes(Number(r.bytes))}</span>
                </div>
                <Progress value={Number(r.bytes)} max={storeMax} label={`${r.name} storage`} />
              </li>
            ))}
            {store.length === 0 ? <li className="text-sm text-muted">No captures stored.</li> : null}
          </ul>
          <p className="mt-4 text-xs text-faint">{bytes(store.reduce((a, r) => a + Number(r.bytes), 0))} in total · captures deleted after 7 days at most</p>
        </Panel>
        <Panel title="Security ledger" subtitle="Append-only">
          <ul className="divide-y divide-border">
            {(audit.data ?? []).map((a) => (
              <li key={a.id} className="flex gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-primary [&_svg]:size-4">{icon(a.action)}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-fg">{ledger(a.action)}</p>
                  <p className="truncate text-xs text-muted">
                    {(a.company_id && nameOf.get(a.company_id)) ?? "Platform"} · {fmtDateTime(a.created_at, "UTC")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <Button asChild variant="ghost" size="sm" className="mt-2">
            <Link href="/platform/audit">Open audit log</Link>
          </Button>
        </Panel>
        <Panel title="Provisioning requests" subtitle={`${prov.data?.length ?? 0} waiting`}>
          <ul className="divide-y divide-border">
            {(prov.data ?? []).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={r.company_name} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-fg">{r.company_name}</span>
                    <span className="block truncate text-xs text-muted">
                      {title(r.source)} · {r.seats} seats · {PLANS[r.plan_id as keyof typeof PLANS]?.name}
                    </span>
                  </span>
                </span>
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/platform/companies?request=${r.id}`}>Review</Link>
                </Button>
              </li>
            ))}
            {(prov.data ?? []).length === 0 ? <li className="py-6 text-sm text-muted">Nothing waiting.</li> : null}
          </ul>
        </Panel>
      </div>
    </>
  );
}
