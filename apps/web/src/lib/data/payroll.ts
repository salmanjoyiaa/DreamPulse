import "server-only";
import { cache } from "react";
import { localDate } from "@dreampulse/core";
import type { DreamPulseClient } from "@dreampulse/db";
import { payrollTasks, type PayFrequency, type PayrollTask, type ReminderRow } from "../payroll";

export const loadReminders = cache(async (sb: DreamPulseClient, companyId: string, tz: string): Promise<ReminderRow[]> => {
  const { data } = await sb.from("payroll_reminders").select("*").eq("company_id", companyId).order("created_at");
  return (data ?? []).map((r) => ({
    id: r.id, title: r.title, cadence: r.cadence as ReminderRow["cadence"], weekday: r.weekday, month_day: r.month_day,
    active: r.active, done_through: r.done_through, created_on: localDate(Date.parse(r.created_at), tz),
  }));
});

/** What the admin should do about payroll now. Shared by the bell, the dashboard and the payroll page. */
export const loadPayrollTasks = cache(async (sb: DreamPulseClient, companyId: string, tz: string): Promise<PayrollTask[]> => {
  const [settings, runs, firstRate, reminders] = await Promise.all([
    sb.from("payroll_settings").select("*").eq("company_id", companyId).maybeSingle(),
    sb.from("payroll_runs").select("id, period_start, period_end, status, total_net, currency").eq("company_id", companyId).order("period_end", { ascending: false }).limit(24),
    sb.from("pay_rates").select("effective_from").eq("company_id", companyId).order("effective_from").limit(1).maybeSingle(),
    loadReminders(sb, companyId, tz),
  ]);
  return payrollTasks({
    today: localDate(Date.now(), tz),
    frequency: (settings.data?.pay_frequency ?? "monthly") as PayFrequency,
    remindAdmin: settings.data?.remind_admin ?? true,
    daysBefore: settings.data?.remind_days_before ?? 2,
    firstRateFrom: firstRate.data?.effective_from ?? null,
    runs: (runs.data ?? []).map((r) => ({ ...r, total_net: Number(r.total_net) })),
    reminders,
  });
});
