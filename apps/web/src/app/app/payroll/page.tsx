import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CalendarRange, Clock3, Users, Wallet } from "lucide-react";
import { localDate } from "@dreampulse/core";
import { Avatar, Chip, EmptyState, Panel, StatCard, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { PayrollTasks } from "@/components/admin/payroll-tasks";
import { loadPayrollTasks, loadReminders } from "@/lib/data/payroll";
import { FREQUENCY_LABEL, RUN_STATUS, money, payType, periodLabel, suggestPeriod, type PayFrequency, type PayPolicy, type PayType } from "@/lib/payroll";
import { requireArea } from "@/lib/session";
import { CurrencyPicker, NewPayRunButton, PayrollSettingsForm, RateEditor } from "./payroll-client";
import { PoliciesPanel } from "./policies-client";
import { RemindersPanel } from "./reminders-client";

export const metadata: Metadata = { title: "Payroll" };

const TABS = [
  { key: "runs", label: "Pay runs" },
  { key: "rates", label: "Pay rates" },
  { key: "policies", label: "Policies" },
  { key: "reminders", label: "Reminders" },
  { key: "settings", label: "Settings" },
] as const;

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/payroll");
  const C = company.company_id;
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "runs") as (typeof TABS)[number]["key"];
  const today = localDate(Date.now(), company.timezone);

  const [settingsRes, runsRes, ratesRes, members, policiesRes, reminders, tasks] = await Promise.all([
    supabase.from("payroll_settings").select("*").eq("company_id", C).maybeSingle(),
    supabase.from("payroll_runs").select("*").eq("company_id", C).order("period_start", { ascending: false }).limit(60),
    supabase.from("pay_rates").select("user_id, pay_type, amount, effective_from").eq("company_id", C).order("effective_from", { ascending: false }),
    loadMembers(supabase, C, { tracked: true }),
    supabase.from("payroll_policies").select("*").eq("company_id", C).order("created_at"),
    loadReminders(supabase, C, company.timezone),
    loadPayrollTasks(supabase, C, company.timezone),
  ]);
  const settings = {
    currency: settingsRes.data?.currency ?? "USD",
    pay_frequency: (settingsRes.data?.pay_frequency ?? "monthly") as PayFrequency,
    overtime_weekly_hours: Number(settingsRes.data?.overtime_weekly_hours ?? 40),
    overtime_multiplier: Number(settingsRes.data?.overtime_multiplier ?? 1.5),
    leave_hours_per_day: Number(settingsRes.data?.leave_hours_per_day ?? 8),
  };
  const auto = { remind_admin: settingsRes.data?.remind_admin ?? true, remind_days_before: settingsRes.data?.remind_days_before ?? 2 };
  const policies = (policiesRes.data ?? []) as PayPolicy[];
  const runs = runsRes.data ?? [];
  // Latest rate in force today per person (future-dated rates are shown as upcoming).
  const current = new Map<string, { pay_type: PayType; amount: number; effective_from: string }>();
  const upcoming = new Map<string, { pay_type: string; amount: number; effective_from: string }>();
  for (const r of ratesRes.data ?? []) {
    const row = { pay_type: r.pay_type as PayType, amount: Number(r.amount), effective_from: r.effective_from };
    if (r.effective_from <= today) {
      if (!current.has(r.user_id)) current.set(r.user_id, row);
    } else if (!upcoming.has(r.user_id) || upcoming.get(r.user_id)!.effective_from > r.effective_from) upcoming.set(r.user_id, row);
  }
  const withRate = members.filter((m) => current.has(m.user_id) || upcoming.has(m.user_id)).length;
  const latest = runs[0] ?? null;
  const lastPaid = runs.find((r) => r.status === "paid") ?? null;
  const suggested = suggestPeriod(settings.pay_frequency, today, latest?.period_end ?? null);
  const cur = settings.currency;

  return (
    <>
      <PageHeader
        title="Payroll"
        description={`${FREQUENCY_LABEL[settings.pay_frequency]} · ${cur} · overtime ${settings.overtime_weekly_hours > 0 ? `after ${settings.overtime_weekly_hours} h a week at ${settings.overtime_multiplier}x` : "off"}`}
        actions={<NewPayRunButton company={C} suggested={suggested} ready={withRate > 0} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Latest pay run" value={latest ? money(latest.total_net, latest.currency) : "—"} note={latest ? `${periodLabel(latest.period_start, latest.period_end)} · ${RUN_STATUS[latest.status]?.label}` : "No pay runs yet"} icon={<Wallet />} />
        <StatCard label="Last paid" value={lastPaid ? money(lastPaid.total_net, lastPaid.currency) : "—"} note={lastPaid?.paid_at ? `On ${fmtDate(localDate(Date.parse(lastPaid.paid_at), company.timezone), { day: "numeric", month: "short" })}` : "Nothing paid yet"} icon={<CalendarRange />} tone={lastPaid ? "up" : "muted"} />
        <StatCard label="Employees with a pay rate" value={`${withRate} / ${members.length}`} note={withRate < members.length ? `${members.length - withRate} still need one` : "Everyone is set up"} icon={<Users />} tone={withRate < members.length ? "warn" : "up"} />
        <StatCard label="Hours in latest run" value={latest ? Number(latest.total_hours).toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"} suffix={latest ? "h" : undefined} note={latest ? `${latest.employees} employee${latest.employees === 1 ? "" : "s"}` : "Tracked from the desktop app"} icon={<Clock3 />} />
      </div>

      {tab === "runs" || tab === "reminders" ? <PayrollTasks tasks={tasks} className="mb-6" /> : null}

      <nav aria-label="Payroll sections" className="mb-5 flex max-w-full gap-1 overflow-x-auto rounded-[12px] border border-border bg-white/[.03] p-1 sm:w-fit">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "runs" ? "/app/payroll" : `/app/payroll?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn("flex-1 rounded-[9px] px-4 py-1.5 text-center text-[13px] whitespace-nowrap transition-colors sm:flex-none", tab === t.key ? "bg-surface-2 text-fg shadow-sm" : "text-muted hover:text-fg")}
          >
            {t.label}
            {t.key === "rates" && withRate < members.length ? <span className="ml-1.5 inline-block size-1.5 rounded-full bg-warning align-middle" aria-label="needs attention" /> : null}
          </Link>
        ))}
      </nav>

      {tab === "runs" ? (
        runs.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<Wallet />}
              title="No pay runs yet"
              description={withRate ? `Start with ${periodLabel(suggested.start, suggested.end)}. DreamPulse calculates every payslip from tracked time and approved leave.` : "Set a pay rate for each employee first, then create your first pay run."}
            />
          </Panel>
        ) : (
          <Panel className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <caption className="sr-only">Pay runs</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted">
                    <th scope="col" className="px-5 py-3.5 font-normal">Period</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">Status</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Employees</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Hours</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Gross</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Policy charges</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Net pay</th>
                    <th scope="col" className="px-5 py-3.5"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id} className="group relative border-b border-border/70 transition-colors last:border-0 hover:bg-white/[.025]">
                      <td className="px-5 py-3.5">
                        <Link href={`/app/payroll/${r.id}`} className="font-medium text-fg after:absolute after:inset-0">
                          {periodLabel(r.period_start, r.period_end)}
                        </Link>
                        {r.note ? <p className="text-xs text-muted">{r.note}</p> : null}
                      </td>
                      <td className="px-3 py-3.5">
                        <Chip tone={RUN_STATUS[r.status]?.tone ?? "neutral"}>{RUN_STATUS[r.status]?.label ?? r.status}</Chip>
                      </td>
                      <td className="px-3 py-3.5 text-right tabular">{r.employees}</td>
                      <td className="px-3 py-3.5 text-right tabular">{Number(r.total_hours).toFixed(1)}</td>
                      <td className="px-3 py-3.5 text-right text-muted tabular">{money(r.total_gross, r.currency)}</td>
                      <td className="px-3 py-3.5 text-right tabular">{Number(r.total_fines) ? <span className="text-danger">−{money(r.total_fines, r.currency)}</span> : <span className="text-faint">—</span>}</td>
                      <td className="px-3 py-3.5 text-right font-medium text-fg tabular">{money(r.total_net, r.currency)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <ArrowUpRight className="ml-auto size-4 text-faint transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : tab === "rates" ? (
        <Panel className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <p className="text-[13px] text-muted">Hourly, weekly or monthly pay for each employee.</p>
            <CurrencyPicker company={C} currency={cur} />
          </div>
          {members.length === 0 ? (
            <EmptyState icon={<Users />} title="No employees yet" description="Add employees under People, then set their pay here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <caption className="sr-only">Pay rates</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted">
                    <th scope="col" className="px-5 py-3.5 font-normal">Employee</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">Pay</th>
                    <th scope="col" className="px-3 py-3.5 text-right font-normal">Rate</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">Since</th>
                    <th scope="col" className="px-5 py-3.5"><span className="sr-only">Edit</span></th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => {
                    const r = current.get(m.user_id);
                    const next = upcoming.get(m.user_id);
                    return (
                      <tr key={m.user_id} className="border-b border-border/70 transition-colors last:border-0 hover:bg-white/[.025]">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={m.name} src={m.avatar} size={32} />
                            <div className="min-w-0">
                              <p className="truncate text-fg">{m.name}</p>
                              <p className="truncate text-xs text-muted">{m.title ?? m.department ?? m.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">{r ? <Chip tone="neutral">{payType(r.pay_type).label}</Chip> : <Chip tone="warning">No rate</Chip>}</td>
                        <td className="px-3 py-3 text-right tabular">
                          {r ? (
                            <span className="font-medium text-fg">
                              {money(r.amount, cur)}
                              <span className="text-xs font-normal text-muted"> / {payType(r.pay_type).per}</span>
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                          {next ? <p className="text-[11px] text-primary">{money(next.amount, cur)} from {fmtDate(next.effective_from, { day: "numeric", month: "short" })}</p> : null}
                        </td>
                        <td className="px-3 py-3 text-muted">{r ? fmtDate(r.effective_from, { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                        <td className="px-5 py-3 text-right">
                          <RateEditor company={C} user={m.user_id} name={m.name} currency={cur} current={r ? { pay_type: r.pay_type, amount: r.amount } : null} today={today} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : tab === "policies" ? (
        <PoliciesPanel company={C} currency={cur} policies={policies} />
      ) : tab === "reminders" ? (
        <RemindersPanel company={C} reminders={reminders} auto={auto} />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
          <Panel title="Payroll settings" subtitle="Used for new pay runs and recalculations.">
            <PayrollSettingsForm key={JSON.stringify(settings)} company={C} initial={settings} />
          </Panel>
          <Panel title="How pay is calculated">
            <ul className="space-y-3 text-sm text-muted">
              <li><span className="text-fg">Hourly:</span> tracked work hours × rate. Hours above the weekly threshold are paid at the overtime rate. Approved paid leave counts as the hours per day you set.</li>
              <li><span className="text-fg">Monthly salary:</span> the monthly amount for a full month, half for a half-month period, otherwise prorated by days. Approved unpaid leave is deducted per working day.</li>
              <li><span className="text-fg">Weekly salary:</span> the weekly amount for every 7 days in the period. A working day is a fifth of it.</li>
              <li><span className="text-fg">Policies:</span> late arrivals, missed days and short hours are charged by the rules you set under Policies.</li>
              <li><span className="text-fg">Adjustments:</span> add a bonus or deductions (tax, advances) to any line while the run is a draft.</li>
              <li><span className="text-fg">Payslips:</span> employees see their own payslip as soon as you approve the run.</li>
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
