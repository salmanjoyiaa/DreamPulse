import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PLANS } from "@dreampulse/config";
import { Avatar, Button, Chip, Panel, Progress, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { money } from "@/lib/data/platform";
import { title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { CompanyMenu, CreateCompany } from "./companies-client";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ plan?: string; request?: string; status?: string; quote?: string }> }) {
  const { supabase } = await requirePlatform("/platform/companies");
  const sp = await searchParams;
  const plan = ["basic", "pro", "enterprise"].includes(sp.plan ?? "") ? sp.plan! : "all";
  const showArchived = sp.status === "archived";
  const [{ data }, req, quote] = await Promise.all([
    supabase.rpc("platform_companies"),
    sp.request && /^[0-9a-f-]{36}$/.test(sp.request) ? adminClient().from("provisioning_requests").select("*").eq("id", sp.request).eq("status", "pending").maybeSingle() : Promise.resolve({ data: null }),
    sp.quote && /^[0-9a-f-]{36}$/.test(sp.quote) ? supabase.from("quote_requests").select("*").eq("id", sp.quote).is("company_id", null).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const q = quote.data;
  const all = data ?? [];
  const live = all.filter((c) => c.status !== "archived");
  const rows = (showArchived ? all.filter((c) => c.status === "archived") : live).filter((c) => plan === "all" || c.plan_id === plan).sort((a, b) => Number(b.seats_used) - Number(a.seats_used));
  const r = req.data;

  return (
    <>
      <PageHeader
        title="Companies"
        description={`${live.length} companies · ${live.reduce((a, c) => a + Number(c.seats_used), 0).toLocaleString()} seats · ${money(live.filter((c) => c.status === "active").reduce((a, c) => a + Number(c.mrr_cents), 0))} MRR`}
        actions={
          <Button asChild variant="secondary">
            <a href="/api/platform/companies" download>
              <Download /> Export
            </a>
          </Button>
        }
      />
      <div className="grid items-start gap-5 2xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="All companies"
          subtitle="Suspend, archive or change plan from the row menu"
          action={
            <SegmentedLinks
              label="Plan"
              active={showArchived ? "archived" : plan}
              items={[
                { value: "all", label: "All", href: "/platform/companies" },
                { value: "enterprise", label: "Enterprise", href: "/platform/companies?plan=enterprise" },
                { value: "pro", label: "Pro", href: "/platform/companies?plan=pro" },
                { value: "basic", label: "Basic", href: "/platform/companies?plan=basic" },
                { value: "archived", label: "Archived", href: "/platform/companies?status=archived", count: all.length - live.length || undefined },
              ]}
            />
          }
          bodyClassName="-mx-6 -mb-6 overflow-x-auto"
        >
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">Companies</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-6 py-3 font-normal">Company</th>
                <th scope="col" className="px-3 py-3 font-normal">Plan</th>
                <th scope="col" className="px-3 py-3 font-normal">Seats</th>
                <th scope="col" className="px-3 py-3 font-normal">Admin security</th>
                <th scope="col" className="px-3 py-3 font-normal">MRR</th>
                <th scope="col" className="px-6 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-border/70 last:border-0">
                  <td className="px-6 py-3">
                    <Link href={`/platform/companies/${c.id}`} className="group flex items-center gap-3">
                      <Avatar name={c.name} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate text-fg group-hover:text-primary">{c.name}</span>
                        <span className="block truncate text-xs text-muted">{c.owner_name ?? c.slug}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <Chip tone={c.plan_id === "enterprise" ? "primary" : c.plan_id === "pro" ? "warning" : "neutral"}>{PLANS[c.plan_id as keyof typeof PLANS]?.name ?? c.plan_id}</Chip>
                    {c.status !== "active" ? <Chip tone={STATUS_TONE[c.status] ?? "neutral"} className="ml-1.5">{title(c.status)}</Chip> : null}
                  </td>
                  <td className="w-40 px-3 py-3">
                    <Progress value={Number(c.seats_used)} max={c.seat_limit} label={`${c.name} seats`} />
                    <span className="mt-1 block text-xs text-muted tabular">
                      {c.seats_used} / {c.seat_limit}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {!c.require_mfa ? <Chip tone="neutral">MFA optional</Chip> : Number(c.admins_without_mfa) ? <Chip tone="warning">MFA pending · {c.admins_without_mfa}</Chip> : <Chip tone="success">MFA on</Chip>}
                  </td>
                  <td className="px-3 py-3 text-fg tabular">{money(Number(c.mrr_cents))}</td>
                  <td className="px-6 py-3 text-right">
                    <CompanyMenu company={{ id: c.id, name: c.name, status: c.status, plan: c.plan_id as "basic" | "pro" | "enterprise", seats: c.seat_limit, used: Number(c.seats_used) }} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted">
                    No companies here.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Panel>
        <div className="2xl:sticky 2xl:top-24">
          <CreateCompany
            key={q?.id ?? r?.id ?? "new"}
            request={
              q
                ? { id: q.id, company_name: q.company, contact_name: q.full_name, contact_email: q.email, seats: q.employees, plan: (q.plan ?? "pro") as "basic" | "pro" | "enterprise", source: "quote", billing: (q.billing ?? "monthly") as "monthly" | "annual" }
                : r
                  ? { id: r.id, company_name: r.company_name, contact_name: r.contact_name, contact_email: r.contact_email, seats: r.seats, plan: r.plan_id as "basic" | "pro" | "enterprise", source: r.source }
                  : null
            }
            zones={Intl.supportedValuesOf("timeZone")}
          />
        </div>
      </div>
    </>
  );
}
