import Link from "next/link";
import { ChevronLeft, ChevronRight, Siren } from "lucide-react";
import { hhmm } from "@dreampulse/core";
import type { DreamPulseClient } from "@dreampulse/db";
import { Avatar, Button, Chip, Panel } from "@dreampulse/ui";
import { SegmentedLinks } from "@/components/segmented-links";
import type { Member } from "@/lib/data/admin";
import { CORRECTION_LABEL, PRIVACY_LABEL, fmtDate, fmtDateTime } from "@/lib/labels";

export type RequestTab = "leave" | "corrections" | "swaps" | "privacy";
export type Decision = "all" | "approved" | "declined";
const PAGE = 20;

type Row = { id: string; user: string; what: string; detail: string | null; reason: string | null; status: string; extra: string | null; urgent: boolean; reviewer: string | null; at: string | null; note: string | null };

async function load(sb: DreamPulseClient, company: string, tz: string, tab: RequestTab, decision: Decision, page: number, nameOf: (id: string | null) => string): Promise<{ rows: Row[]; total: number }> {
  const statuses = decision === "all" ? ["approved", "declined"] : [decision];
  const from = (page - 1) * PAGE;
  const to = from + PAGE - 1;
  const count = { count: "exact" as const };
  const span = (a: string, b: string) => `${fmtDate(a)}${a === b ? "" : ` – ${fmtDate(b)}`}`;
  if (tab === "leave") {
    const r = await sb.from("leave_requests").select("*, type:leave_types(name)", count).eq("company_id", company).in("status", statuses).order("reviewed_at", { ascending: false, nullsFirst: false }).range(from, to);
    return {
      total: r.count ?? 0,
      rows: (r.data ?? []).map((x) => ({
        id: x.id, user: x.user_id, what: x.type?.name ?? "Leave", detail: `${span(x.starts_on, x.ends_on)} · ${Number(x.days)} day${Number(x.days) === 1 ? "" : "s"}`, reason: x.reason || null, status: x.status,
        extra: x.status === "approved" && x.paid !== null ? (x.paid ? "Paid" : "Unpaid") : null, urgent: x.is_emergency, reviewer: x.reviewer_id, at: x.reviewed_at, note: x.review_note,
      })),
    };
  }
  if (tab === "corrections") {
    const r = await sb.from("time_corrections").select("*, project:projects(name)", count).eq("company_id", company).in("status", statuses).order("reviewed_at", { ascending: false, nullsFirst: false }).range(from, to);
    return {
      total: r.count ?? 0,
      rows: (r.data ?? []).map((x) => {
        const time = x.started_at && x.ended_at ? `${hhmm(x.started_at, tz)}–${hhmm(x.ended_at, tz)}` : x.ended_at ? `out at ${hhmm(x.ended_at, tz)}` : x.minutes ? `${x.minutes} min` : null;
        return { id: x.id, user: x.user_id, what: CORRECTION_LABEL[x.kind] ?? x.kind, detail: [fmtDate(x.work_date), time, x.project?.name].filter(Boolean).join(" · "), reason: x.reason, status: x.status, extra: null, urgent: false, reviewer: x.reviewer_id, at: x.reviewed_at, note: x.review_note };
      }),
    };
  }
  if (tab === "swaps") {
    const r = await sb.from("shift_swaps").select("*", count).eq("company_id", company).in("status", statuses).order("reviewed_at", { ascending: false, nullsFirst: false }).range(from, to);
    return {
      total: r.count ?? 0,
      rows: (r.data ?? []).map((x) => ({ id: x.id, user: x.user_id, what: "Shift swap", detail: `${fmtDate(x.shift_date)} · with ${nameOf(x.counterpart_user_id)}`, reason: x.note, status: x.status, extra: null, urgent: false, reviewer: x.reviewer_id, at: x.reviewed_at, note: x.review_note })),
    };
  }
  const r = await sb.from("privacy_requests").select("*", count).eq("company_id", company).in("status", statuses).order("handled_at", { ascending: false, nullsFirst: false }).range(from, to);
  return {
    total: r.count ?? 0,
    rows: (r.data ?? []).map((x) => ({ id: x.id, user: x.user_id, what: PRIVACY_LABEL[x.kind] ?? x.kind, detail: `Requested ${fmtDate(x.created_at.slice(0, 10))}`, reason: x.reason || null, status: x.status, extra: null, urgent: false, reviewer: x.handled_by, at: x.handled_at, note: x.response })),
  };
}

/** Table of approved and declined requests, newest decision first. */
export async function DecidedRequests({ supabase, companyId, tz, tab, decision, page, members }: { supabase: DreamPulseClient; companyId: string; tz: string; tab: RequestTab; decision: Decision; page: number; members: Member[] }) {
  const byId = new Map(members.map((m) => [m.user_id, m]));
  const nameOf = (id: string | null) => (id ? (byId.get(id)?.name ?? "Former member") : "—");
  const { rows, total } = await load(supabase, companyId, tz, tab, decision, page, nameOf);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (o: { decision?: Decision; page?: number }) => {
    const p = new URLSearchParams({ tab });
    const dec = o.decision ?? decision;
    if (dec !== "all") p.set("decision", dec);
    if (o.page && o.page > 1) p.set("page", String(o.page));
    return `/app/approvals?${p}#decided`;
  };

  return (
    <Panel
      id="decided"
      className="mt-8 scroll-mt-20"
      title="Approved and declined"
      subtitle={total ? `${total} request${total === 1 ? "" : "s"}, newest decision first` : "Decisions are kept here"}
      action={
        <SegmentedLinks
          label="Decision"
          active={decision}
          items={[
            { value: "all", label: "All", href: href({ decision: "all" }) },
            { value: "approved", label: "Approved", href: href({ decision: "approved" }) },
            { value: "declined", label: "Declined", href: href({ decision: "declined" }) },
          ]}
        />
      }
      bodyClassName="-mx-5 -mb-5"
    >
      {rows.length === 0 ? (
        <p className="border-t border-border px-5 py-8 text-center text-sm text-muted">{decision === "all" ? "Nothing has been decided yet." : `Nothing ${decision} yet.`}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <caption className="sr-only">Approved and declined requests</caption>
            <thead>
              <tr className="border-y border-border bg-white/[.015] text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3 font-normal">Person</th>
                <th scope="col" className="px-3 py-3 font-normal">Request</th>
                <th scope="col" className="px-3 py-3 font-normal">Decision</th>
                <th scope="col" className="px-3 py-3 font-normal">Reviewed by</th>
                <th scope="col" className="px-5 py-3 font-normal">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/70 align-top transition-colors last:border-0 hover:bg-white/[.02]">
                  <td className="px-5 py-3.5">
                    <Link href={`/app/people/${r.user}`} className="group flex items-center gap-3">
                      <Avatar name={nameOf(r.user)} src={byId.get(r.user)?.avatar} size={32} />
                      <span className="min-w-0">
                        <span className="block max-w-[170px] truncate font-medium text-fg group-hover:text-primary">{nameOf(r.user)}</span>
                        <span className="block max-w-[170px] truncate text-xs text-muted">{byId.get(r.user)?.department ?? byId.get(r.user)?.title ?? ""}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="flex items-center gap-2 text-fg">
                      {r.what}
                      {r.urgent ? (
                        <Chip tone="danger" dot={false}>
                          <Siren className="size-3" aria-hidden="true" /> Emergency
                        </Chip>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted tabular">{r.detail}</p>
                    {r.reason ? <p className="mt-1 max-w-[280px] truncate text-xs text-faint" title={r.reason}>“{r.reason}”</p> : null}
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <Chip tone={r.status === "approved" ? "success" : "danger"}>{r.status === "approved" ? "Approved" : "Declined"}</Chip>
                    {r.extra ? <span className="ml-2 text-xs text-muted">{r.extra}</span> : null}
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="text-fg">{nameOf(r.reviewer)}</p>
                    <p className="mt-0.5 text-xs whitespace-nowrap text-muted tabular">{r.at ? fmtDateTime(r.at, tz) : "—"}</p>
                  </td>
                  <td className="px-5 py-3.5 text-muted">
                    <span className="block max-w-[240px]">{r.note || "—"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between border-t border-border px-5 py-3 text-[13px] text-muted">
          <span className="tabular">
            Page {page} of {pages}
          </span>
          <span className="flex gap-2">
            {page > 1 ? (
              <Button asChild size="sm" variant="secondary">
                <Link href={href({ page: page - 1 })}>
                  <ChevronLeft /> Newer
                </Link>
              </Button>
            ) : null}
            {page < pages ? (
              <Button asChild size="sm" variant="secondary">
                <Link href={href({ page: page + 1 })}>
                  Older <ChevronRight />
                </Link>
              </Button>
            ) : null}
          </span>
        </nav>
      ) : null}
    </Panel>
  );
}
