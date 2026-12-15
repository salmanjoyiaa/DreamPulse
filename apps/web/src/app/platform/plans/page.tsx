import type { Metadata } from "next";
import { Check } from "lucide-react";
import { PLAN_FEATURES } from "@dreampulse/config";
import { Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { money } from "@/lib/data/platform";
import { requirePlatform } from "@/lib/session";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const { supabase } = await requirePlatform("/platform/plans");
  const [{ data: plans }, { data: companies }] = await Promise.all([supabase.from("plans").select("*").order("sort_order"), supabase.rpc("platform_companies")]);
  return (
    <>
      <PageHeader title="Plans" description="Per-seat pricing. Change a company’s plan from its row menu on Companies." />
      <ul className="grid gap-5 lg:grid-cols-3">
        {(plans ?? []).map((p) => {
          const cos = (companies ?? []).filter((c) => c.plan_id === p.id && c.status === "active");
          return (
            <li key={p.id} className="card p-6">
              <p className="display text-2xl text-fg">{p.name}</p>
              <p className="mt-1 text-sm text-muted">{p.summary}</p>
              <p className="display mt-5 text-4xl text-fg">
                ${(p.price_per_seat_cents / 100).toFixed(0)}
                <span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-muted">per seat a month</span>
              </p>
              <ul className="mt-5 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-fg">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> {PLAN_FEATURES[f]?.label ?? f}
                    {PLAN_FEATURES[f]?.roadmap ? <span className="text-xs text-muted">(roadmap)</span> : null}
                  </li>
                ))}
              </ul>
              <dl className="mt-6 grid grid-cols-2 gap-y-1.5 border-t border-border pt-4 text-sm">
                <dt className="text-muted">Companies</dt>
                <dd className="text-right text-fg tabular">{cos.length}</dd>
                <dt className="text-muted">Seats in use</dt>
                <dd className="text-right text-fg tabular">{cos.reduce((a, c) => a + Number(c.seats_used), 0).toLocaleString()}</dd>
                <dt className="text-muted">MRR</dt>
                <dd className="text-right text-fg tabular">{money(cos.reduce((a, c) => a + Number(c.mrr_cents), 0))}</dd>
              </dl>
            </li>
          );
        })}
      </ul>
      <Panel title="How billing works" className="mt-5">
        <p className="max-w-3xl text-sm text-muted">
          Companies pay for licensed seats, not people who happened to sign in. Seats are set when a company is created and changed by the platform team. Invoices are issued outside DreamPulse; MRR here is seats × plan price for active companies.
        </p>
      </Panel>
    </>
  );
}
