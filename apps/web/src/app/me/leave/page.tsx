import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { localDate } from "@dreampulse/core";
import { Chip, EmptyState, Panel, Ring, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { CancelRequest } from "@/components/cancel-request";
import { REQUEST_LABEL, fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { LeavePlanner } from "./leave-planner";

export const metadata: Metadata = { title: "Leave" };

export default async function MyLeavePage() {
  const { session, supabase, company } = await requireArea("me", "/me/leave");
  const C = company.company_id;
  const today = localDate(Date.now(), company.timezone);
  const year = Number(today.slice(0, 4));

  const [types, balances, requests, holidays] = await Promise.all([
    supabase.from("leave_types").select("*").eq("company_id", C).eq("is_active", true).order("name"),
    supabase.from("leave_balances").select("*").eq("company_id", C).eq("user_id", session.user_id).eq("year", year),
    supabase.from("leave_requests").select("*, type:leave_types(name, color)").eq("company_id", C).eq("user_id", session.user_id).order("starts_on", { ascending: false }).limit(30),
    supabase.from("holidays").select("*").eq("company_id", C).gte("on_date", `${year}-01-01`).lte("on_date", `${year + 1}-12-31`).order("on_date"),
  ]);
  const upcoming = (holidays.data ?? []).filter((h) => h.on_date >= today).slice(0, 6);
  const bal = new Map((balances.data ?? []).map((b) => [b.leave_type_id, b]));
  const pendingDays = (requests.data ?? []).filter((r) => r.status === "pending");

  return (
    <>
      <PageHeader
        title="Leave"
        description={`Plan time off against your company’s policy · ${year} balances`}
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {(types.data ?? [])
          .filter((t) => Number(t.annual_days) > 0)
          .map((t) => {
            const b = bal.get(t.id);
            const entitled = Number(b?.entitled_days ?? t.annual_days);
            const used = Number(b?.used_days ?? 0);
            const left = Math.max(0, entitled - used);
            const waiting = pendingDays.filter((r) => r.leave_type_id === t.id).reduce((s, r) => s + Number(r.days ?? 0), 0);
            return (
              <Panel key={t.id} title={t.name} subtitle={t.paid ? "Paid" : "Unpaid"}>
                <div className="flex items-center gap-5">
                  <Ring value={entitled ? (left / entitled) * 100 : 0} size={104} stroke={10} label={`${left} of ${entitled} days left`}>
                    <span className="display text-2xl text-fg tabular">{left}</span>
                    <span className="text-[11px] text-muted">days left</span>
                  </Ring>
                  <dl className="space-y-1 text-sm">
                    <div className="flex gap-2"><dt className="text-muted">Entitled</dt><dd className="text-fg tabular">{entitled}</dd></div>
                    <div className="flex gap-2"><dt className="text-muted">Used</dt><dd className="text-fg tabular">{used}</dd></div>
                    {waiting ? <div className="flex gap-2"><dt className="text-muted">Pending</dt><dd className="text-accent tabular">{waiting}</dd></div> : null}
                  </dl>
                </div>
              </Panel>
            );
          })}
      </div>

      <div className="mt-5">
        {(types.data ?? []).length ? (
          <LeavePlanner
            companyId={C}
            today={today}
            holidays={(holidays.data ?? []).map((h) => ({ on_date: h.on_date, name: h.name }))}
            busy={(requests.data ?? []).filter((r) => r.status === "pending" || r.status === "approved").map((r) => ({ starts_on: r.starts_on, ends_on: r.ends_on, status: r.status, color: r.type?.color ?? "#9d9894", name: r.type?.name ?? "Leave" }))}
            types={(types.data ?? []).map((t) => {
              const b = bal.get(t.id);
              const entitled = Number(b?.entitled_days ?? t.annual_days);
              return {
                id: t.id, name: t.name, color: t.color, paid: t.paid, notice: t.notice_days, annual: Number(t.annual_days),
                left: t.paid && Number(t.annual_days) > 0 ? Math.max(0, entitled - Number(b?.used_days ?? 0)) : null,
                allowEmergency: t.allow_emergency, maxDays: t.max_days_per_request === null ? null : Number(t.max_days_per_request),
              };
            })}
          />
        ) : (
          <Panel><EmptyState icon={<CalendarDays />} title="Leave isn’t set up yet" description="Your admin hasn’t added any leave types." /></Panel>
        )}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="My requests">
          {(requests.data ?? []).length === 0 ? (
            <EmptyState icon={<CalendarDays />} title="No leave requested yet" description="Request time off and your admin is notified." />
          ) : (
            <ul className="divide-y divide-border">
              {(requests.data ?? []).map((r) => (
                <li key={r.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.type?.color ?? "#9d9894" }} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm text-fg">
                        {r.type?.name} · {fmtDate(r.starts_on)}
                        {r.ends_on !== r.starts_on ? ` – ${fmtDate(r.ends_on)}` : ""} <span className="text-muted">({Number(r.days)} day{Number(r.days) === 1 ? "" : "s"}{r.half_day ? ", half" : ""})</span>
                      </p>
                      {r.review_note ? <p className="mt-0.5 text-xs text-muted">Admin: {r.review_note}</p> : r.reason ? <p className="mt-0.5 truncate text-xs text-muted">{r.reason}</p> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.is_emergency ? <Chip tone="danger">Emergency</Chip> : null}
                    {r.status === "approved" && r.paid !== null ? <Chip tone={r.paid ? "success" : "neutral"}>{r.paid ? "Paid" : "Unpaid"}</Chip> : null}
                    <Chip tone={STATUS_TONE[r.status] ?? "neutral"}>{REQUEST_LABEL[r.status] ?? r.status}</Chip>
                    {r.status === "pending" || (r.status === "approved" && r.starts_on > today) ? <CancelRequest table="leave_requests" id={r.id} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Upcoming holidays">
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted">No company holidays scheduled.</p>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((h) => (
                <li key={h.id} className="flex items-center justify-between text-sm">
                  <span className="text-fg">{h.name}</span>
                  <Chip tone="violet">{fmtDate(h.on_date, { weekday: "short", day: "numeric", month: "short" })}</Chip>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
