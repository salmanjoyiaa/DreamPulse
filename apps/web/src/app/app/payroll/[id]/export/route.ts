import { NextResponse } from "next/server";
import { requireArea } from "@/lib/session";
import { loadMembers } from "@/lib/data/admin";
import { fineDetails } from "@/lib/payroll";

/** CSV of one pay run, for accounting or a bank's bulk-payment upload. Admins only (requireArea). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  const { supabase, company } = await requireArea("app", "/app/payroll");
  const [run, lines, members] = await Promise.all([
    supabase.from("payroll_runs").select("*").eq("id", id).eq("company_id", company.company_id).maybeSingle(),
    supabase.from("payroll_lines").select("*").eq("run_id", id),
    loadMembers(supabase, company.company_id, { tracked: true, includeInactive: true }),
  ]);
  if (!run.data) return new NextResponse("Not found", { status: 404 });
  const who = new Map(members.map((m) => [m.user_id, m]));
  // Guard against spreadsheet formula injection in names and notes.
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Employee", "Email", "Pay type", "Rate", "Regular hours", "Overtime hours", "Paid leave days", "Unpaid leave days", "Base pay", "Overtime pay", "Leave pay", "Unpaid leave deduction", "Bonus", "Scheduled hours", "Times late", "Minutes late", "Days absent", "Hours short", "Policy charges", "Charges waived", "Charge details", "Deductions", "Gross", "Net", "Currency", "Note"];
  const rows = (lines.data ?? []).map((l) => {
    const m = who.get(l.user_id);
    return [m?.name ?? "Former employee", m?.email ?? "", l.pay_type, l.rate, (l.regular_minutes / 60).toFixed(2), (l.overtime_minutes / 60).toFixed(2), l.paid_leave_days, l.unpaid_leave_days, l.base_pay, l.overtime_pay, l.leave_pay, l.leave_deduction, l.bonus, (l.expected_minutes / 60).toFixed(2), l.late_count, l.late_minutes, l.absent_days, (l.short_minutes / 60).toFixed(2), l.fines, l.fines_waived ? "yes" : "no", fineDetails(l.fine_details).map((f) => `${f.name}: ${f.amount}`).join("; "), l.deductions, l.gross, l.net, run.data!.currency, l.note ?? ""];
  });
  const csv = [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new NextResponse(`﻿${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payroll-${run.data.period_start}-to-${run.data.period_end}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
