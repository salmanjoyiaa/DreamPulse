import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, localDate, startOfWeek } from "@dreampulse/core";
import { Button, Chip, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { HolidayManager, LeaveTypeEditor } from "./leave-client";

export const metadata: Metadata = { title: "Leave" };

export default async function AdminLeavePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/leave");
  const C = company.company_id;
  const today = localDate(Date.now(), company.timezone);
  const sp = await searchParams;
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today.slice(0, 7);
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number) as [number, number];
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${month}-${String(daysInMonth).padStart(2, "0")}`;
  const gridStart = startOfWeek(first);
  const weeks = Math.ceil((((new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7) + daysInMonth) / 7);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);

  const [members, leave, types, holidays] = await Promise.all([
    loadMembers(supabase, C),
    supabase.from("leave_requests").select("id, user_id, starts_on, ends_on, status, type:leave_types(name, color)").eq("company_id", C).in("status", ["approved", "pending"]).lte("starts_on", last).gte("ends_on", first),
    supabase.from("leave_types").select("*").eq("company_id", C).order("name"),
    supabase.from("holidays").select("*").eq("company_id", C).gte("on_date", `${y}-01-01`).order("on_date"),
  ]);
  const nameOf = new Map(members.map((x) => [x.user_id, x.name]));
  const holidayOn = new Map((holidays.data ?? []).map((h) => [h.on_date, h.name]));
  const onDay = (d: string) => (leave.data ?? []).filter((l) => l.starts_on <= d && l.ends_on >= d);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`));

  return (
    <>
      <PageHeader title="Leave" description="Team calendar, leave types and company holidays" actions={<LeaveTypeEditor companyId={C} />} />
      <div className="grid gap-5 2xl:grid-cols-[1fr_380px]">
        <Panel
          title={monthLabel}
          subtitle="Approved and pending leave"
          action={
            <div className="flex items-center gap-1">
              <Button asChild variant="secondary" size="icon-sm" aria-label="Previous month">
                <Link href={`/app/leave?month=${prev}`}><ChevronLeft /></Link>
              </Button>
              <Button asChild variant="secondary" size="icon-sm" aria-label="Next month">
                <Link href={`/app/leave?month=${next}`}><ChevronRight /></Link>
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-border bg-border text-xs" role="grid" aria-label={`Leave calendar for ${monthLabel}`}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} role="columnheader" className="bg-surface-2 px-2 py-2 text-center text-muted">
                {d}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => {
              const d = addDays(gridStart, i);
              const inMonth = d.slice(0, 7) === month;
              const items = inMonth ? onDay(d) : [];
              const holiday = holidayOn.get(d);
              return (
                <div key={d} role="gridcell" className={cn("min-h-[96px] bg-surface p-1.5", !inMonth && "bg-surface-2/60", d === today && "ring-1 ring-primary/60 ring-inset")}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className={cn("tabular", inMonth ? "text-fg" : "text-faint", d === today && "font-semibold text-primary")}>{Number(d.slice(8))}</span>
                    {holiday ? <span className="truncate text-[10px] text-violet" title={holiday}>{holiday}</span> : null}
                  </div>
                  <ul className="space-y-0.5">
                    {items.slice(0, 3).map((l) => (
                      <li key={l.id} className={cn("truncate rounded px-1.5 py-0.5 text-[11px] text-fg", l.status === "pending" && "border border-dashed border-current opacity-80")} style={{ background: `${l.type?.color ?? "#a1a1aa"}33`, color: l.type?.color ?? undefined }} title={`${nameOf.get(l.user_id)} · ${l.type?.name} · ${l.status}`}>
                        {nameOf.get(l.user_id)?.split(" ")[0] ?? "?"}
                      </li>
                    ))}
                    {items.length > 3 ? <li className="px-1 text-[10px] text-muted">+{items.length - 3} more</li> : null}
                  </ul>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Dashed entries are pending approval.</p>
        </Panel>
        <div className="space-y-5">
          <Panel title="Leave types">
            <ul className="divide-y divide-border">
              {(types.data ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="size-2.5 rounded-full" style={{ background: t.color }} aria-hidden="true" />
                    <div>
                      <p className="text-sm text-fg">{t.name} {!t.is_active ? <Chip tone="neutral">Off</Chip> : null}</p>
                      <p className="text-xs text-muted">
                        {Number(t.annual_days)} days/year · {t.notice_days}d notice · {t.paid ? "paid" : "unpaid"}
                        {Number(t.carry_over_days) ? ` · carry ${Number(t.carry_over_days)}` : ""}
                        {t.max_days_per_request ? ` · max ${Number(t.max_days_per_request)}/request` : ""}
                        {t.allow_emergency ? " · emergencies allowed" : ""}
                      </p>
                    </div>
                  </div>
                  <LeaveTypeEditor companyId={C} type={{ id: t.id, name: t.name, color: t.color, paid: t.paid, annual_days: Number(t.annual_days), notice_days: t.notice_days, carry_over_days: Number(t.carry_over_days), is_active: t.is_active, allow_emergency: t.allow_emergency, max_days_per_request: t.max_days_per_request === null ? null : Number(t.max_days_per_request) }} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Company holidays" subtitle={`${y}`}>
            <HolidayManager companyId={C} holidays={(holidays.data ?? []).map((h) => ({ id: h.id, name: h.name, on_date: h.on_date, label: fmtDate(h.on_date, { weekday: "short", day: "numeric", month: "short" }) }))} />
          </Panel>
        </div>
      </div>
    </>
  );
}
