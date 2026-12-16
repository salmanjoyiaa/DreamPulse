import type { Metadata } from "next";
import { AlertTriangle, Download, Inbox, Siren } from "lucide-react";
import { addDays, hhmm, localDate } from "@dreampulse/core";
import { Avatar, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { DecidedRequests } from "@/components/admin/decided-requests";
import { ReviewButtons } from "@/components/admin/review-buttons";
import { LeaveDecision } from "@/components/admin/leave-decision";
import { adminCounts } from "@/lib/data/admin-counts";
import { loadMembers } from "@/lib/data/admin";
import { CORRECTION_LABEL, PRIVACY_LABEL, fmtDate, fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Approvals" };
const TABS = ["leave", "corrections", "swaps", "privacy"] as const;
const POLICY_FLAG: Record<string, string> = { short_notice: "Short notice", over_balance: "Over balance", too_long: "Longer than allowed", past_dates: "Past dates" };

function Card({ who, photo, sub, children, actions, badge, urgent }: { who: string; photo?: string | null; sub: React.ReactNode; children: React.ReactNode; actions: React.ReactNode; badge?: React.ReactNode; urgent?: boolean }) {
  return (
    <li className={urgent ? "card border-danger/40 p-5 shadow-[0_0_0_1px_rgba(232,82,122,.15),0_20px_50px_-30px_rgba(232,82,122,.5)] sm:p-6" : "card p-5 sm:p-6"}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-4">
          <Avatar name={who} src={photo} size={42} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-fg">{who}</p>
              <Chip tone="warning">Pending</Chip>
              {badge}
            </div>
            <p className="mt-0.5 text-sm text-muted">{sub}</p>
            <div className="mt-3">{children}</div>
          </div>
        </div>
        <div className="shrink-0">{actions}</div>
      </div>
    </li>
  );
}

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ tab?: string; decision?: string; page?: string }> }) {
  const { session, supabase, company } = await requireArea("app", "/app/approvals");
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab) ?? "leave";
  const decision = sp.decision === "approved" || sp.decision === "declined" ? sp.decision : "all";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const C = company.company_id;
  const tz = company.timezone;
  const year = Number(localDate(Date.now(), tz).slice(0, 4));
  const [counts, members] = await Promise.all([adminCounts(supabase, C), loadMembers(supabase, C, { includeInactive: true })]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const photoOf = new Map(members.map((m) => [m.user_id, m.avatar]));
  const deptOf = new Map(members.map((m) => [m.user_id, m.department]));
  const self = (id: string) => id === session.user_id;

  let body: React.ReactNode = null;
  if (tab === "leave") {
    const [reqs, others, balances] = await Promise.all([
      supabase.from("leave_requests").select("*, type:leave_types(name, color, paid, notice_days)").eq("company_id", C).eq("status", "pending").order("is_emergency", { ascending: false }).order("starts_on"),
      supabase.from("leave_requests").select("user_id, starts_on, ends_on, status").eq("company_id", C).in("status", ["approved", "pending"]),
      supabase.from("leave_balances").select("user_id, leave_type_id, entitled_days, used_days").eq("company_id", C).eq("year", year),
    ]);
    const bal = new Map((balances.data ?? []).map((b) => [`${b.user_id}|${b.leave_type_id}`, b]));
    body = (reqs.data ?? []).length ? (
      <ul className="space-y-4">
        {(reqs.data ?? []).map((r) => {
          const who = nameOf.get(r.user_id) ?? "Someone";
          const overlap = (others.data ?? []).filter((o) => o.user_id !== r.user_id && deptOf.get(o.user_id) && deptOf.get(o.user_id) === deptOf.get(r.user_id) && o.starts_on <= r.ends_on && o.ends_on >= r.starts_on);
          const b = bal.get(`${r.user_id}|${r.leave_type_id}`);
          const after = b ? Number(b.entitled_days) - Number(b.used_days) - Number(r.days ?? 0) : null;
          return (
            <Card
              key={r.id}
              who={who}
              photo={photoOf.get(r.user_id)}
              urgent={r.is_emergency}
              badge={r.is_emergency ? <Chip tone="danger"><Siren className="size-3" aria-hidden="true" /> Emergency</Chip> : null}
              sub={`${r.type?.name ?? "Leave"} · ${r.type?.paid ? "paid type" : "unpaid type"} · requested ${fmtDateTime(r.created_at, tz)}`}
              actions={self(r.user_id) ? <p className="text-xs text-muted">Another admin reviews your own requests.</p> : <LeaveDecision id={r.id} who={who.split(" ")[0] ?? who} days={Number(r.days)} defaultPaid={!!r.type?.paid && !(r.policy_flags ?? []).includes("over_balance")} typeName={r.type?.name ?? "leave"} />}
            >
              <p className="display text-2xl text-fg">
                {fmtDate(r.starts_on, { weekday: "short", day: "numeric", month: "short" })}
                {r.ends_on !== r.starts_on ? ` – ${fmtDate(r.ends_on, { weekday: "short", day: "numeric", month: "short" })}` : ""}
              </p>
              <p className="mt-1 text-sm text-muted">
                {Number(r.days)} working day{Number(r.days) === 1 ? "" : "s"}
                {r.half_day ? " (half day)" : ""}
                {after !== null ? <> · balance after approval <span className={after < 0 ? "text-danger" : "text-fg"}>{after} days</span></> : null}
              </p>
              {(r.policy_flags ?? []).length ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(r.policy_flags ?? []).map((f) => (
                    <Chip key={f} tone="warning">{POLICY_FLAG[f] ?? f}</Chip>
                  ))}
                </div>
              ) : null}
              {r.reason ? <p className={r.is_emergency ? "mt-3 rounded-lg border-l-2 border-danger bg-danger/[.06] px-3 py-2 text-sm text-fg" : "mt-2 text-sm text-fg"}>“{r.reason}”</p> : null}
              {overlap.length ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-accent">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  {overlap.length} other{overlap.length === 1 ? "" : "s"} in {deptOf.get(r.user_id)} off on overlapping days: {[...new Set(overlap.map((o) => nameOf.get(o.user_id)))].slice(0, 3).join(", ")}
                </p>
              ) : null}
            </Card>
          );
        })}
      </ul>
    ) : null;
  }
  if (tab === "corrections") {
    const { data } = await supabase.from("time_corrections").select("*, project:projects(name), entry:time_entries!time_corrections_time_entry_id_fkey(started_at, ended_at)").eq("company_id", C).eq("status", "pending").order("created_at");
    body = (data ?? []).length ? (
      <ul className="space-y-4">
        {(data ?? []).map((c) => (
          <Card key={c.id} who={nameOf.get(c.user_id) ?? "Someone"} sub={`${CORRECTION_LABEL[c.kind] ?? c.kind} · ${fmtDate(c.work_date, { weekday: "short", day: "numeric", month: "short" })}`} actions={self(c.user_id) ? <p className="text-xs text-muted">Another admin reviews your own requests.</p> : <ReviewButtons kind="correction" id={c.id} size="md" />}>
            <p className="text-sm text-fg">
              {c.kind === "add_time" && c.started_at && c.ended_at ? <>Add {hhmm(c.started_at, tz)}–{hhmm(c.ended_at, tz)}{c.project?.name ? ` to ${c.project.name}` : ""}</> : null}
              {c.kind === "missing_clock_out" && c.ended_at ? <>Clock out at {hhmm(c.ended_at, tz)}{c.entry?.started_at ? ` (session started ${hhmm(c.entry.started_at, tz)})` : ""}</> : null}
              {c.kind === "overtime" ? <>{c.minutes} minutes of overtime</> : null}
              {c.kind === "change_project" ? <>Move {c.entry?.started_at ? `${hhmm(c.entry.started_at, tz)}–${c.entry.ended_at ? hhmm(c.entry.ended_at, tz) : "open"}` : "a block"} to {c.project?.name ?? "another project"}</> : null}
            </p>
            <p className="mt-1.5 text-sm text-muted">“{c.reason}”</p>
          </Card>
        ))}
      </ul>
    ) : null;
  }
  if (tab === "swaps") {
    const { data } = await supabase.from("shift_swaps").select("*").eq("company_id", C).eq("status", "pending").order("shift_date");
    body = (data ?? []).length ? (
      <ul className="space-y-4">
        {(data ?? []).map((s) => (
          <Card key={s.id} who={nameOf.get(s.user_id) ?? "Someone"} sub={`Shift swap with ${nameOf.get(s.counterpart_user_id) ?? "a colleague"}`} actions={<ReviewButtons kind="swap" id={s.id} size="md" />}>
            <p className="display text-2xl text-fg">{fmtDate(s.shift_date, { weekday: "long", day: "numeric", month: "short" })}</p>
            {s.note ? <p className="mt-1.5 text-sm text-muted">“{s.note}”</p> : null}
          </Card>
        ))}
      </ul>
    ) : null;
  }
  if (tab === "privacy") {
    const { data } = await supabase.from("privacy_requests").select("*, capture:captures(captured_at, app_name)").eq("company_id", C).eq("status", "pending").order("created_at");
    body = (data ?? []).length ? (
      <ul className="space-y-4">
        {(data ?? []).map((p) => (
          <Card key={p.id} who={nameOf.get(p.user_id) ?? "Someone"} sub={`${PRIVACY_LABEL[p.kind] ?? p.kind} · ${fmtDateTime(p.created_at, tz)}`} actions={<ReviewButtons kind="privacy" id={p.id} size="md" approveLabel={p.kind === "capture_delete" ? "Delete capture" : "Mark done"} />}>
            {p.capture ? <p className="text-sm text-fg">Capture at {fmtDateTime(p.capture.captured_at, tz)}{p.capture.app_name ? ` · ${p.capture.app_name}` : ""}</p> : null}
            <p className="mt-1.5 text-sm text-muted">“{p.reason}”</p>
            <p className="mt-2 text-xs text-faint">Respond within 30 days. Your response is shown to the employee.</p>
          </Card>
        ))}
      </ul>
    ) : null;
  }

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Requests from your team. Every decision is recorded and the person is notified."
        actions={
          <a href={`/api/export/leave?from=${addDays(localDate(Date.now(), tz), -365)}`} download className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg transition-colors hover:border-border-strong hover:bg-surface-hover">
            <Download className="size-4" aria-hidden="true" /> Leave register
          </a>
        }
      />
      <SegmentedLinks
        label="Request types"
        active={tab}
        className="mb-6"
        items={[
          { value: "leave", label: "Leave", href: "/app/approvals?tab=leave", count: counts.leave },
          { value: "corrections", label: "Corrections", href: "/app/approvals?tab=corrections", count: counts.corrections },
          { value: "swaps", label: "Swaps", href: "/app/approvals?tab=swaps", count: counts.swaps },
          { value: "privacy", label: "Privacy", href: "/app/approvals?tab=privacy", count: counts.privacy },
        ]}
      />
      {body ?? (
        <Panel>
          <EmptyState icon={<Inbox />} title="Nothing waiting" description="New requests appear here, and in your notifications." className="py-8" />
        </Panel>
      )}
      <DecidedRequests supabase={supabase} companyId={C} tz={tz} tab={tab} decision={decision} page={page} members={members} />
    </>
  );
}
