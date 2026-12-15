import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarClock, FileText, Mail, MessageCircle, Phone, Users } from "lucide-react";
import { CountryFlag } from "@/components/country-flag";
import { PLANS, countryName } from "@dreampulse/config";
import { Avatar, Button, Chip, EmptyState, Panel, type ChipTone } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { fmtDateTime } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { QuoteActions } from "./quote-actions";

export const metadata: Metadata = { title: "Quotations" };

const TABS = ["open", "won", "closed", "all"] as const;
const STATUS: Record<string, { label: string; tone: ChipTone }> = {
  new: { label: "New", tone: "primary" },
  contacted: { label: "Contacted", tone: "violet" },
  quoted: { label: "Quote sent", tone: "warning" },
  won: { label: "Won", tone: "success" },
  lost: { label: "Lost", tone: "neutral" },
  spam: { label: "Spam", tone: "danger" },
};
const START: Record<string, string> = { asap: "As soon as possible", "1-month": "Within a month", "3-months": "Within three months", exploring: "Just exploring" };
const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase } = await requirePlatform("/platform/quotes");
  const sp = await searchParams;
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as (typeof TABS)[number]) : "open";
  const { data } = await supabase.from("quote_requests").select("*").order("created_at", { ascending: false }).limit(300);
  const all = data ?? [];
  const groups = {
    open: all.filter((q) => ["new", "contacted", "quoted"].includes(q.status)),
    won: all.filter((q) => q.status === "won"),
    closed: all.filter((q) => ["lost", "spam"].includes(q.status)),
    all,
  };
  const rows = groups[tab];
  const pipeline = groups.open.reduce((s, q) => s + (q.quoted_price_cents ? q.quoted_price_cents / 100 : q.employees * PLANS[(q.plan ?? "pro") as keyof typeof PLANS].pricePerSeat), 0);
  const seats = groups.open.reduce((s, q) => s + q.employees, 0);

  return (
    <>
      <PageHeader title="Quotations" description="Requests from the pricing page. Reply personally, record the quote, then create the company and its admin in one step." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        {[
          { label: "Open requests", value: String(groups.open.length), sub: `${groups.open.filter((q) => q.status === "new").length} not contacted yet` },
          { label: "Seats in pipeline", value: seats.toLocaleString("en-US"), sub: "Expected employees, open requests" },
          { label: "Monthly value in pipeline", value: money(pipeline), sub: "Quoted price, or list price if not quoted" },
        ].map((k) => (
          <div key={k.label} className="card p-5">
            <p className="text-xs text-muted">{k.label}</p>
            <p className="display mt-2 text-3xl text-fg">{k.value}</p>
            <p className="mt-1 text-xs text-faint">{k.sub}</p>
          </div>
        ))}
      </div>
      <SegmentedLinks
        label="Filter"
        active={tab}
        className="mb-5"
        items={[
          { value: "open", label: "Open", href: "/platform/quotes", count: groups.open.length },
          { value: "won", label: "Won", href: "/platform/quotes?tab=won", count: groups.won.length },
          { value: "closed", label: "Lost & spam", href: "/platform/quotes?tab=closed", count: groups.closed.length },
          { value: "all", label: "All", href: "/platform/quotes?tab=all", count: all.length },
        ]}
      />
      {rows.length === 0 ? (
        <Panel>
          <EmptyState icon={<FileText />} title="No quotation requests here" description="Requests from the pricing page appear here, newest first." />
        </Panel>
      ) : (
        <ul className="space-y-4">
          {rows.map((q) => {
            const plan = (q.plan ?? "pro") as keyof typeof PLANS;
            const list = q.employees * PLANS[plan].pricePerSeat;
            const st = STATUS[q.status] ?? { label: q.status, tone: "neutral" as ChipTone };
            const subject = encodeURIComponent(`Your DreamPulse quotation for ${q.company}`);
            const body = encodeURIComponent(
              `Hi ${q.full_name.split(" ")[0]},\n\nThank you for your interest in DreamPulse. For ${q.employees} employees on the ${PLANS[plan].name} plan (${q.billing ?? "monthly"} billing), our quote is:\n\n  ...\n\nHappy to walk you through it on a call.\n\nBest regards,`,
            );
            const wa = `https://wa.me/${q.phone.slice(1)}`;
            return (
              <li key={q.id} className="card p-5 transition-colors hover:border-border-strong sm:p-6">
                <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <Avatar name={q.company} size={46} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="display text-lg text-fg">{q.company}</p>
                        <Chip tone={st.tone}>{st.label}</Chip>
                        {q.company_id ? (
                          <Link href={`/platform/companies/${q.company_id}`} className="text-xs text-primary hover:underline">
                            Open company
                          </Link>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-sm text-muted">
                        {q.full_name}
                        {q.job_title ? `, ${q.job_title}` : ""} · <CountryFlag code={q.country} /> {countryName(q.country)} · {fmtDateTime(q.created_at, "UTC")} UTC
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg">
                        <span className="flex items-center gap-1.5"><Users className="size-4 text-muted" aria-hidden="true" /> <b className="font-medium tabular">{q.employees.toLocaleString("en-US")}</b> employees</span>
                        <span className="flex items-center gap-1.5"><Building2 className="size-4 text-muted" aria-hidden="true" /> {PLANS[plan].name}{q.plan ? "" : " (not chosen)"} · {q.billing ?? "billing not chosen"}</span>
                        {q.start_by ? <span className="flex items-center gap-1.5"><CalendarClock className="size-4 text-muted" aria-hidden="true" /> {START[q.start_by] ?? q.start_by}</span> : null}
                      </div>
                      <p className="mt-2 text-sm text-muted">
                        List price {money(list)}/month
                        {q.quoted_price_cents !== null ? <> · <span className="text-success">quoted {money(q.quoted_price_cents / 100)}/month</span></> : null}
                      </p>
                      {q.message ? <p className="mt-3 max-w-2xl rounded-lg border-l-2 border-border-strong bg-surface-2/60 px-3 py-2 text-sm text-fg">“{q.message}”</p> : null}
                      {q.internal_notes ? <p className="mt-2 max-w-2xl text-xs text-faint">Notes: {q.internal_notes}</p> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-3 xl:items-end">
                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="secondary">
                        <a href={`mailto:${q.email}?subject=${subject}&body=${body}`}>
                          <Mail /> {q.email}
                        </a>
                      </Button>
                      <Button asChild size="sm" variant="secondary">
                        <a href={`tel:${q.phone}`}>
                          <Phone /> {q.phone}
                        </a>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <a href={wa} target="_blank" rel="noopener noreferrer">
                          <MessageCircle /> WhatsApp
                        </a>
                      </Button>
                    </div>
                    <QuoteActions id={q.id} status={q.status} notes={q.internal_notes ?? ""} price={q.quoted_price_cents !== null ? q.quoted_price_cents / 100 : null} listPrice={list} hasCompany={!!q.company_id} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
