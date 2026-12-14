import type { Metadata } from "next";
import { ArrowLeftRight } from "lucide-react";
import { localDate } from "@dreampulse/core";
import { Chip, EmptyState, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { CancelRequest } from "@/components/cancel-request";
import { CORRECTION_LABEL, PRIVACY_LABEL, REQUEST_LABEL, fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { SwapRequestButton } from "./swap-form";

export const metadata: Metadata = { title: "Requests" };

export default async function MyRequestsPage() {
  const { session, supabase, company } = await requireArea("me", "/me/requests");
  const C = company.company_id;
  const me = session.user_id;
  const [swaps, corrections, leave, privacy, colleagues] = await Promise.all([
    supabase.from("shift_swaps").select("*").eq("company_id", C).or(`user_id.eq.${me},counterpart_user_id.eq.${me}`).order("created_at", { ascending: false }).limit(20),
    supabase.from("time_corrections").select("id, kind, work_date, status, created_at").eq("company_id", C).eq("user_id", me).order("created_at", { ascending: false }).limit(10),
    supabase.from("leave_requests").select("id, starts_on, ends_on, status, created_at").eq("company_id", C).eq("user_id", me).order("created_at", { ascending: false }).limit(10),
    supabase.from("privacy_requests").select("id, kind, status, created_at").eq("company_id", C).eq("user_id", me).order("created_at", { ascending: false }).limit(10),
    supabase.rpc("colleagues", { p_company: C }),
  ]);
  const names = new Map((colleagues.data ?? []).map((c) => [c.user_id, c.full_name]));
  const all = [
    ...(corrections.data ?? []).map((r) => ({ id: r.id, table: "time_corrections" as const, what: `${CORRECTION_LABEL[r.kind] ?? r.kind} · ${fmtDate(r.work_date)}`, status: r.status, at: r.created_at })),
    ...(leave.data ?? []).map((r) => ({ id: r.id, table: "leave_requests" as const, what: `Leave · ${fmtDate(r.starts_on)}${r.ends_on !== r.starts_on ? ` – ${fmtDate(r.ends_on)}` : ""}`, status: r.status, at: r.created_at })),
    ...(privacy.data ?? []).map((r) => ({ id: r.id, table: "privacy_requests" as const, what: PRIVACY_LABEL[r.kind] ?? r.kind, status: r.status, at: r.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <PageHeader
        title="Requests"
        description="Everything you asked your admin for, in one place"
        actions={<SwapRequestButton companyId={C} today={localDate(Date.now(), company.timezone)} colleagues={(colleagues.data ?? []).filter((c) => c.user_id !== me)} />}
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Shift swaps" subtitle="Both people and your admin see a swap">
          {(swaps.data ?? []).length === 0 ? (
            <EmptyState icon={<ArrowLeftRight />} title="No swaps" description="Need someone to cover a shift? Request a swap with a colleague." />
          ) : (
            <ul className="divide-y divide-border">
              {(swaps.data ?? []).map((s) => {
                const mine = s.user_id === me;
                const other = names.get(mine ? s.counterpart_user_id : s.user_id) ?? "A colleague";
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm text-fg">{mine ? `You asked ${other}` : `${other} asked you`} · {fmtDate(s.shift_date, { weekday: "short", day: "numeric", month: "short" })}</p>
                      {s.note ? <p className="mt-0.5 truncate text-xs text-muted">{s.note}</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Chip tone={STATUS_TONE[s.status] ?? "neutral"}>{REQUEST_LABEL[s.status] ?? s.status}</Chip>
                      {mine && s.status === "pending" ? <CancelRequest table="shift_swaps" id={s.id} /> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Other requests" subtitle="Corrections, leave and privacy">
          {all.length === 0 ? (
            <p className="text-sm text-muted">Nothing requested yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {all.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <p className="min-w-0 truncate text-sm text-fg">{r.what}</p>
                  <div className="flex items-center gap-2">
                    <Chip tone={STATUS_TONE[r.status] ?? "neutral"}>{REQUEST_LABEL[r.status] ?? r.status}</Chip>
                    {r.status === "pending" ? <CancelRequest table={r.table} id={r.id} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
