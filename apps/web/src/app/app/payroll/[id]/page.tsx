import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Clock3, Users, Wallet, Zap } from "lucide-react";
import { Avatar, Button, Chip, Panel, StatCard } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { fmtDateTime } from "@/lib/labels";
import { RUN_STATUS, fineDetails, fineReason, hm, money, payType, periodLabel } from "@/lib/payroll";
import { requireArea } from "@/lib/session";
import { LineEditor, RunActions } from "../payroll-client";

export const metadata: Metadata = { title: "Pay run" };

export default async function PayRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, company } = await requireArea("app", "/app/payroll");
  const C = company.company_id;
  const [runRes, linesRes, members, ratesRes] = await Promise.all([
    supabase.from("payroll_runs").select("*").eq("id", id).eq("company_id", C).maybeSingle(),
    supabase.from("payroll_lines").select("*").eq("run_id", id).order("net", { ascending: false }),
    loadMembers(supabase, C, { tracked: true, includeInactive: true }),
    supabase.from("pay_rates").select("user_id").eq("company_id", C),
  ]);
  const run = runRes.data;
  if (!run) notFound();
  const lines = linesRes.data ?? [];
  const who = new Map(members.map((m) => [m.user_id, m]));
  const withRate = new Set((ratesRes.data ?? []).map((r) => r.user_id));
  const missing = members.filter((m) => m.status === "active" && !withRate.has(m.user_id));
  const cur = run.currency;
  const sum = (k: "overtime_minutes" | "regular_minutes" | "expected_minutes" | "overtime_pay" | "bonus" | "deductions") => lines.reduce((s, l) => s + Number(l[k]), 0);
  const status = RUN_STATUS[run.status] ?? { label: run.status, tone: "neutral" as const };

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/app/payroll">
          <ArrowLeft /> Payroll
        </Link>
      </Button>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {periodLabel(run.period_start, run.period_end)}
            <Chip tone={status.tone}>{status.label}</Chip>
          </span>
        }
        description={
          run.status === "paid" && run.paid_at
            ? `Paid ${fmtDateTime(run.paid_at, company.timezone)}`
            : run.status === "approved" && run.approved_at
              ? `Approved ${fmtDateTime(run.approved_at, company.timezone)} · payslips are visible to employees`
              : `Draft · calculated from time tracked ${run.period_start} to ${run.period_end}${run.note ? ` · ${run.note}` : ""}`
        }
        actions={<RunActions id={run.id} status={run.status as "draft" | "approved" | "paid"} employees={run.employees} total={Number(run.total_net)} currency={cur} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Net pay" value={money(run.total_net, cur)} note={`Gross ${money(run.total_gross, cur)}`} icon={<Wallet />} tone="up" />
        <StatCard label="Employees" value={run.employees} note={missing.length && run.status === "draft" ? `${missing.length} without a pay rate` : "On this pay run"} icon={<Users />} tone={missing.length && run.status === "draft" ? "warn" : "muted"} />
        <StatCard label="Hours worked" value={hm(sum("regular_minutes") + sum("overtime_minutes"))} note={sum("expected_minutes") ? `of ${hm(sum("expected_minutes"))} scheduled` : `${hm(sum("overtime_minutes"))} overtime`} icon={<Clock3 />} />
        <StatCard label="Overtime and bonuses" value={money(sum("overtime_pay") + sum("bonus"), cur)} note={`${money(Number(run.total_fines) + sum("deductions"), cur)} taken off`} icon={<Zap />} />
      </div>

      {missing.length && run.status === "draft" ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning/[.08] px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-fg">
            <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />
            Not on this run: {missing.slice(0, 3).map((m) => m.name).join(", ")}
            {missing.length > 3 ? ` and ${missing.length - 3} more` : ""}. They have no pay rate.
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link href="/app/payroll?tab=rates">Set pay rates</Link>
          </Button>
        </div>
      ) : null}

      <Panel className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] text-sm">
            <caption className="sr-only">Pay lines</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3.5 font-normal">Employee</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Rate</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Hours</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Overtime</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Leave</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Attendance</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Base</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Bonus</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Policy charges</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Deductions</th>
                <th scope="col" className="px-3 py-3.5 text-right font-normal">Net pay</th>
                <th scope="col" className="px-4 py-3.5"><span className="sr-only">Adjust</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => {
                const m = who.get(l.user_id);
                const name = m?.name ?? "Former employee";
                const deductions = Number(l.deductions) + Number(l.leave_deduction);
                const fines = fineDetails(l.fine_details);
                const facts = [l.late_count ? `${l.late_count}× late (${hm(l.late_minutes)})` : "", l.absent_days ? `${l.absent_days}d absent` : "", l.short_minutes ? `${hm(l.short_minutes)} short` : ""].filter(Boolean);
                return (
                  <tr key={l.id} className="border-b border-border/70 transition-colors last:border-0 hover:bg-white/[.025]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} src={m?.avatar} size={32} />
                        <div className="min-w-0">
                          <p className="truncate text-fg">{name}</p>
                          <p className="truncate text-xs text-muted">{l.note ?? m?.title ?? payType(l.pay_type).label}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right text-muted tabular">
                      {money(l.rate, cur)}
                      <span className="text-xs">/{payType(l.pay_type).short}</span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular">
                      {hm(l.regular_minutes)}
                      {l.expected_minutes ? <span className="block text-xs text-muted">of {hm(l.expected_minutes)}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-right tabular">
                      {l.overtime_minutes ? (
                        <span>
                          {hm(l.overtime_minutes)}
                          <span className="block text-xs text-muted">{money(l.overtime_pay, cur)}</span>
                        </span>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular">
                      {Number(l.paid_leave_days) || Number(l.unpaid_leave_days) ? (
                        <span className="text-xs text-muted">
                          {Number(l.paid_leave_days) ? `${Number(l.paid_leave_days)}d paid` : ""}
                          {Number(l.paid_leave_days) && Number(l.unpaid_leave_days) ? " · " : ""}
                          {Number(l.unpaid_leave_days) ? `${Number(l.unpaid_leave_days)}d unpaid` : ""}
                        </span>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs whitespace-nowrap">
                      {facts.length ? facts.map((f) => <span key={f} className="block text-warning">{f}</span>) : <span className="text-faint">—</span>}
                    </td>
                    <td className="px-3 py-3 text-right tabular">{money(Number(l.base_pay) + Number(l.leave_pay), cur)}</td>
                    <td className="px-3 py-3 text-right tabular">{Number(l.bonus) ? <span className="text-success">+{money(l.bonus, cur)}</span> : <span className="text-faint">—</span>}</td>
                    <td className="px-3 py-3 text-right tabular" title={fines.map((f) => `${f.name}: ${fineReason(f)}, ${money(f.amount, cur)}`).join("\n") || undefined}>
                      {!Number(l.fines) ? (
                        <span className="text-faint">—</span>
                      ) : l.fines_waived ? (
                        <span className="text-muted">
                          <s>{money(l.fines, cur)}</s>
                          <span className="block text-xs text-success">Waived</span>
                        </span>
                      ) : (
                        <span className="text-danger">
                          −{money(l.fines, cur)}
                          <span className="block text-xs text-muted">{fines.length === 1 ? fines[0]!.name : `${fines.length} policies`}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular">{deductions ? <span className="text-danger">−{money(deductions, cur)}</span> : <span className="text-faint">—</span>}</td>
                    <td className="px-3 py-3 text-right font-semibold text-fg tabular">{money(l.net, cur)}</td>
                    <td className="px-4 py-3 text-right">{run.status === "draft" ? <LineEditor key={`${l.id}:${l.fines}:${l.fines_waived}`} line={{ id: l.id, bonus: Number(l.bonus), deductions: Number(l.deductions), note: l.note, fines_waived: l.fines_waived, fine_details: fines }} name={name} currency={cur} /> : null}</td>
                  </tr>
                );
              })}
            </tbody>
            {lines.length ? (
              <tfoot>
                <tr className="border-t border-border bg-white/[.02] text-sm">
                  <td className="px-5 py-3.5 font-medium text-fg">Total</td>
                  <td />
                  <td className="px-3 py-3.5 text-right tabular">{hm(sum("regular_minutes"))}</td>
                  <td className="px-3 py-3.5 text-right tabular">{hm(sum("overtime_minutes"))}</td>
                  <td colSpan={6} className="px-3 py-3.5 text-right text-muted tabular">Gross {money(run.total_gross, cur)}</td>
                  <td className="px-3 py-3.5 text-right font-semibold text-primary tabular">{money(run.total_net, cur)}</td>
                  <td />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
        {lines.length === 0 ? <p className="px-5 py-10 text-center text-sm text-muted">Nobody to pay in this period. Set pay rates, then recalculate.</p> : null}
      </Panel>
    </>
  );
}
