import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { PLANS } from "@dreampulse/config";
import { Avatar, Button, Chip, EmptyState, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Provisioning" };

export default async function ProvisioningPage() {
  await requirePlatform("/platform/provisioning");
  const db = adminClient();
  const [reqs, demos] = await Promise.all([
    db.from("provisioning_requests").select("*").order("created_at", { ascending: false }).limit(50),
    db.from("demo_requests").select("*").order("created_at", { ascending: false }).limit(50),
  ]);
  const pending = (reqs.data ?? []).filter((r) => r.status === "pending");
  const handled = (reqs.data ?? []).filter((r) => r.status !== "pending");
  return (
    <>
      <PageHeader title="Provisioning" description="Requests for new companies, and demo requests from the website." />
      <Panel title="Waiting" subtitle={`${pending.length} request${pending.length === 1 ? "" : "s"}`}>
        {pending.length === 0 ? (
          <EmptyState icon={<Inbox />} title="Nothing waiting" />
        ) : (
          <ul className="divide-y divide-border">
            {pending.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3">
                  <Avatar name={r.company_name} size={40} />
                  <span>
                    <span className="block font-medium text-fg">{r.company_name}</span>
                    <span className="block text-sm text-muted">
                      {r.contact_name} · {r.contact_email} · {r.seats} seats · {PLANS[r.plan_id as keyof typeof PLANS]?.name} · {title(r.source)}
                    </span>
                    <span className="block text-xs text-faint">{fmtDateTime(r.created_at, "UTC")}</span>
                  </span>
                </span>
                <Button asChild>
                  <Link href={`/platform/companies?request=${r.id}`}>Review and create</Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="Demo requests" subtitle="From the website form">
          {(demos.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">No demo requests yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {(demos.data ?? []).map((d) => (
                <li key={d.id} className="py-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-fg">
                      {d.full_name} · {d.company}
                    </span>
                    <span className="text-xs text-faint">{fmtDateTime(d.created_at, "UTC")}</span>
                  </div>
                  <p className="text-muted">
                    <a href={`mailto:${d.email}`} className="hover:text-primary">{d.email}</a> · {d.team_size} people
                  </p>
                  {d.message ? <p className="mt-1 text-muted">“{d.message}”</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Handled">
          <ul className="divide-y divide-border">
            {handled.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="text-fg">{r.company_name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-faint">{r.handled_at ? fmtDateTime(r.handled_at, "UTC") : ""}</span>
                  <Chip tone={STATUS_TONE[r.status] ?? "neutral"}>{title(r.status)}</Chip>
                </span>
              </li>
            ))}
            {handled.length === 0 ? <li className="py-3 text-sm text-muted">Nothing yet.</li> : null}
          </ul>
        </Panel>
      </div>
    </>
  );
}
