import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Wallet } from "lucide-react";
import { Chip, EmptyState, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { RUN_STATUS, describePolicy, fineDetails, fineReason, hm, money, payType, periodLabel, type PayPolicy } from "@/lib/payroll";
import { requireArea } from "@/lib/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Payslips" };

export default async function PayslipsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { session, supabase, company } = await requireArea("me", "/me/payslips");
  const { id } = await searchParams;
  // Row security returns only this person's lines from approved or paid runs.
  const { data } = await supabase
    .from("payroll_lines")
    .select("*, run:payroll_runs!inner(id, period_start, period_end, status, currency, paid_at, approved_at)")
    .eq("company_id", company.company_id)
    .eq("user_id", session.user_id);
  const [rules, settings] = await Promise.all([
    supabase.from("payroll_policies").select("*").eq("company_id", company.company_id).eq("active", true).order("created_at"),
    supabase.from("payroll_settings").select("currency").eq("company_id", company.company_id).maybeSingle(),
  ]);
  const policies = (rules.data ?? []) as PayPolicy[];
  const slips = (data ?? []).sort((a, b) => (a.run.period_start < b.run.period_start ? 1 : -1));
  const open = slips.find((s) => s.run.id === id) ?? slips[0] ?? null;

  return (
    <>
      <PageHeader title="Payslips" description={`Your pay from ${company.company_name}, calculated from your tracked time and approved leave.`} actions={open ? <PrintButton /> : null} />
      {slips.length === 0 ? (
        <Panel>
          <EmptyState icon={<Wallet />} title="No payslips yet" description="Your payslip appears here once your admin approves a pay run." />
        </Panel>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
          <nav aria-label="Payslips" className="space-y-2 print:hidden">
            {slips.map((s) => {
              const active = s.id === open?.id;
              return (
                <Link
                  key={s.id}
                  href={`/me/payslips?id=${s.run.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn("card group flex items-center justify-between gap-3 p-4 transition", active ? "border-primary/40 bg-copper" : "hover:-translate-y-px hover:border-border-strong")}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-fg">{periodLabel(s.run.period_start, s.run.period_end)}</span>
                    <span className="mt-0.5 block text-xs text-muted tabular">{money(s.net, s.run.currency)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Chip tone={RUN_STATUS[s.run.status]?.tone ?? "neutral"}>{RUN_STATUS[s.run.status]?.label}</Chip>
                    <ArrowUpRight className="size-4 text-faint transition group-hover:text-primary" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </nav>
          {open ? (
            <article className="card overflow-hidden p-0 print:border-0 print:shadow-none" aria-label="Payslip">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-[radial-gradient(120%_120%_at_0%_0%,rgba(250,100,54,.14),transparent_55%)] px-6 py-6 sm:px-8">
                <div>
                  <p className="text-xs tracking-wide text-faint uppercase">Payslip · {company.company_name}</p>
                  <h2 className="display mt-1 text-2xl text-fg">{periodLabel(open.run.period_start, open.run.period_end)}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {session.full_name} · {`${money(open.rate, open.run.currency)} per ${payType(open.pay_type).per}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted">Net pay</p>
                  <p className="text-3xl font-semibold tracking-tight text-fg tabular-nums">{money(open.net, open.run.currency)}</p>
                  <Chip tone={RUN_STATUS[open.run.status]?.tone ?? "neutral"}>{open.run.status === "paid" ? "Paid" : "Approved, payment pending"}</Chip>
                </div>
              </header>
              <div className="grid gap-8 px-6 py-6 sm:px-8 md:grid-cols-2">
                <section>
                  <h3 className="mb-3 text-xs font-medium tracking-wide text-faint uppercase">Time</h3>
                  <dl className="space-y-2.5 text-sm">
                    <Row k="Regular hours" v={hm(open.regular_minutes)} />
                    <Row k="Overtime" v={open.overtime_minutes ? hm(open.overtime_minutes) : "—"} />
                    {open.expected_minutes ? <Row k="Scheduled hours" v={hm(open.expected_minutes)} /> : null}
                    <Row k="Late arrivals" v={open.late_count ? `${open.late_count} · ${hm(open.late_minutes)}` : "—"} />
                    <Row k="Missed days" v={open.absent_days ? String(open.absent_days) : "—"} />
                    {open.short_minutes ? <Row k="Short of schedule" v={hm(open.short_minutes)} /> : null}
                    <Row k="Paid leave" v={Number(open.paid_leave_days) ? `${Number(open.paid_leave_days)} days` : "—"} />
                    <Row k="Unpaid leave" v={Number(open.unpaid_leave_days) ? `${Number(open.unpaid_leave_days)} days` : "—"} />
                  </dl>
                </section>
                <section>
                  <h3 className="mb-3 text-xs font-medium tracking-wide text-faint uppercase">Pay</h3>
                  <dl className="space-y-2.5 text-sm">
                    <Row k={open.pay_type === "hourly" ? "Hours worked" : "Salary"} v={money(open.base_pay, open.run.currency)} />
                    {Number(open.overtime_pay) ? <Row k="Overtime" v={money(open.overtime_pay, open.run.currency)} /> : null}
                    {Number(open.leave_pay) ? <Row k="Paid leave" v={money(open.leave_pay, open.run.currency)} /> : null}
                    {Number(open.bonus) ? <Row k="Bonus" v={`+${money(open.bonus, open.run.currency)}`} tone="text-success" /> : null}
                    {Number(open.leave_deduction) ? <Row k="Unpaid leave" v={`−${money(open.leave_deduction, open.run.currency)}`} tone="text-danger" /> : null}
                    <div className="border-t border-border pt-2.5">
                      <Row k="Gross" v={money(open.gross, open.run.currency)} />
                    </div>
                    {fineDetails(open.fine_details).map((f) => (
                      <Row key={f.policy} k={`${f.name} (${fineReason(f)})`} v={open.fines_waived ? "Waived" : `−${money(f.amount, open.run.currency)}`} tone={open.fines_waived ? "text-success" : "text-danger"} />
                    ))}
                    {Number(open.deductions) ? <Row k="Deductions" v={`−${money(open.deductions, open.run.currency)}`} tone="text-danger" /> : null}
                    <div className="flex items-center justify-between border-t border-border pt-2.5 text-base font-semibold text-fg">
                      <dt>Net pay</dt>
                      <dd className="tabular">{money(open.net, open.run.currency)}</dd>
                    </div>
                  </dl>
                </section>
              </div>
              {open.note ? <p className="border-t border-border px-6 py-4 text-sm text-muted sm:px-8">Note: {open.note}</p> : null}
            </article>
          ) : null}
        </div>
      )}
      {policies.length ? (
        <Panel className="mt-5 print:hidden" title="Pay policies" subtitle={`The rules ${company.company_name} applies to pay.`}>
          <ul className="space-y-3 text-sm">
            {policies.map((p) => (
              <li key={p.id}>
                <span className="font-medium text-fg">{p.name}</span>
                <span className="mt-0.5 block text-[13px] text-muted">{describePolicy(p, settings.data?.currency ?? "USD")}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}

function Row({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className={cn("text-fg tabular", tone)}>{v}</dd>
    </div>
  );
}
