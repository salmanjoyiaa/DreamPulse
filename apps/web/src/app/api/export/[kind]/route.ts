import { NextResponse, type NextRequest } from "next/server";
import { addDays, dayBounds, localDate } from "@dreampulse/core";
import { toCsv } from "@/lib/csv";
import { loadMembers } from "@/lib/data/admin";
import { requireArea } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const KINDS = ["timesheet", "summary", "projects", "leave", "leave_summary", "apps", "sites"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FLAG_LABEL: Record<string, string> = { short_notice: "short notice", over_balance: "over balance", too_long: "over max length", past_dates: "past dates" };
type Kind = (typeof KINDS)[number];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const hours = (s: number | null | undefined) => (s ? Math.round((s / 3600) * 100) / 100 : 0);

/** Fetches every row of a query in pages of 1000 (the API's row cap). */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await page(i, i + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000 || out.length >= 200_000) return out;
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  if (!(KINDS as readonly string[]).includes(kind)) return NextResponse.json({ error: "Unknown export" }, { status: 404 });
  const { session, supabase, company } = await requireArea("app", "/app/reports");
  const C = company.company_id;
  const today = localDate(Date.now(), company.timezone);
  const sp = req.nextUrl.searchParams;
  const to = DAY.test(sp.get("to") ?? "") ? sp.get("to")! : today;
  const from = DAY.test(sp.get("from") ?? "") ? sp.get("from")! : addDays(to, -30);
  if (from > to || Date.parse(to) - Date.parse(from) > 366 * 86400_000) return NextResponse.json({ error: "Pick a range of up to one year." }, { status: 400 });

  const members = await loadMembers(supabase, C, { includeInactive: true });
  const who = new Map(members.map((m) => [m.user_id, m]));
  let csv = "";

  if (kind === "timesheet") {
    const rows = await all((a, b) =>
      supabase.from("attendance_days").select("user_id, work_date, status, first_in, last_out, work_seconds, break_seconds, idle_seconds, goal_seconds, late_minutes").eq("company_id", C).gte("work_date", from).lte("work_date", to).order("work_date").order("user_id").range(a, b),
    );
    const t = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-GB", { timeZone: company.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)) : "");
    csv = toCsv(
      ["Date", "Name", "Username", "Department", "Status", "First in", "Last out", "Worked (h)", "Breaks (h)", "Paused (h)", "Goal (h)", "Late (min)"],
      rows.map((r) => [r.work_date, who.get(r.user_id)?.name, who.get(r.user_id)?.username, who.get(r.user_id)?.department, r.status, t(r.first_in), t(r.last_out), hours(r.work_seconds), hours(r.break_seconds), hours(r.idle_seconds), hours(r.goal_seconds), r.late_minutes]),
    );
  }
  if (kind === "summary") {
    const { data, error } = await supabase.rpc("attendance_summary", { p_company: C, p_from: from, p_to: to });
    if (error) throw error;
    csv = toCsv(
      ["Name", "Username", "Department", "Days worked", "Worked (h)", "Goal (h)", "Breaks (h)", "Late days", "Late (min)", "Missing clock-outs", "Leave days", "Absent days"],
      (data ?? []).map((r) => [who.get(r.user_id)?.name, who.get(r.user_id)?.username, who.get(r.user_id)?.department, r.days_worked, hours(r.work_seconds), hours(r.goal_seconds), hours(r.break_seconds), r.late_days, r.late_minutes, r.missing_clock_outs, r.leave_days, r.absent_days]),
    );
  }
  if (kind === "projects") {
    const startIso = dayBounds(from, company.timezone).start.toISOString();
    const endIso = dayBounds(to, company.timezone).end.toISOString();
    const [{ data: projects }, rows] = await Promise.all([
      supabase.from("projects").select("id, name, code, billable, budget_hours").eq("company_id", C),
      all((a, b) => supabase.from("time_entries").select("user_id, project_id, started_at, ended_at").eq("company_id", C).eq("kind", "work").gte("started_at", startIso).lt("started_at", endIso).order("started_at").range(a, b)),
    ]);
    const p = new Map((projects ?? []).map((x) => [x.id, x]));
    const agg = new Map<string, number>();
    for (const e of rows) {
      const k = `${e.project_id ?? ""}|${e.user_id}`;
      agg.set(k, (agg.get(k) ?? 0) + (Date.parse(e.ended_at ?? new Date().toISOString()) - Date.parse(e.started_at)) / 1000);
    }
    csv = toCsv(
      ["Project", "Code", "Billable", "Name", "Username", "Hours"],
      [...agg.entries()].map(([k, s]) => {
        const [pid, uid] = k.split("|") as [string, string];
        const proj = p.get(pid);
        return [proj?.name ?? "Unassigned", proj?.code ?? "", proj ? (proj.billable ? "yes" : "no") : "", who.get(uid)?.name, who.get(uid)?.username, hours(s)];
      }).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    );
  }
  if (kind === "leave" || kind === "leave_summary") {
    // Optional: one employee's record only.
    const person = UUID.test(sp.get("user") ?? "") ? sp.get("user")! : null;
    const rows = await all((a, b) => {
      let q = supabase
        .from("leave_requests")
        .select("user_id, starts_on, ends_on, days, half_day, status, reason, created_at, is_emergency, policy_flags, paid, reviewer_id, reviewed_at, review_note, type:leave_types(name, paid)")
        .eq("company_id", C).lte("starts_on", to).gte("ends_on", from);
      if (person) q = q.eq("user_id", person);
      return q.order("starts_on").range(a, b);
    });
    const name = (id: string | null) => (id ? (who.get(id)?.name ?? "") : "");
    if (kind === "leave") {
      csv = toCsv(
        ["Name", "Username", "Department", "Type", "From", "To", "Working days", "Half day", "Status", "Decision", "Emergency", "Policy exceptions", "Employee reason", "Reviewed by", "Reviewed at", "Admin note", "Requested"],
        rows.map((r) => [
          name(r.user_id), who.get(r.user_id)?.username, who.get(r.user_id)?.department, r.type?.name, r.starts_on, r.ends_on, Number(r.days), r.half_day ? "yes" : "no", r.status,
          r.status === "approved" ? (r.paid ? "paid" : "unpaid") : "", r.is_emergency ? "yes" : "no", (r.policy_flags ?? []).map((f) => FLAG_LABEL[f] ?? f).join("; "),
          r.reason, name(r.reviewer_id), r.reviewed_at?.slice(0, 16).replace("T", " ") ?? "", r.review_note ?? "", r.created_at.slice(0, 10),
        ]),
      );
    } else {
      // One line per person and leave type: approved paid / unpaid days, pending, declined, emergencies.
      const agg = new Map<string, { paid: number; unpaid: number; pending: number; declined: number; emergency: number; requests: number }>();
      for (const r of rows) {
        const k = `${r.user_id}|${r.type?.name ?? "Leave"}`;
        const a = agg.get(k) ?? { paid: 0, unpaid: 0, pending: 0, declined: 0, emergency: 0, requests: 0 };
        const d = Number(r.days);
        if (r.status === "approved") {
          if (r.paid) a.paid += d;
          else a.unpaid += d;
        }
        if (r.status === "pending") a.pending += d;
        if (r.status === "declined") a.declined += d;
        if (r.is_emergency) a.emergency += 1;
        if (r.status !== "cancelled") a.requests += 1;
        agg.set(k, a);
      }
      csv = toCsv(
        ["Name", "Username", "Department", "Type", "Approved paid days", "Approved unpaid days", "Pending days", "Declined days", "Emergency requests", "Requests"],
        [...agg]
          .map(([k, a]) => {
            const [uid, type] = k.split("|") as [string, string];
            const m = who.get(uid);
            return [m?.name, m?.username, m?.department, type, a.paid, a.unpaid, a.pending, a.declined, a.emergency, a.requests];
          })
          .sort((x, y) => String(x[0]).localeCompare(String(y[0])) || String(x[3]).localeCompare(String(y[3]))),
      );
    }
  }

  if (kind === "apps" || kind === "sites") {
    // Time per person per app (or website domain) in the period. Names and domains only, never titles, pages or URLs.
    const rows =
      kind === "apps"
        ? (await all((a, b) => supabase.from("app_usage").select("user_id, day, app_name, seconds").eq("company_id", C).gte("day", from).lte("day", to).order("day").order("id").range(a, b))).map((r) => ({ user_id: r.user_id, day: r.day, name: r.app_name, seconds: r.seconds }))
        : (await all((a, b) => supabase.from("site_usage").select("user_id, day, domain, seconds").eq("company_id", C).gte("day", from).lte("day", to).order("day").order("id").range(a, b))).map((r) => ({ user_id: r.user_id, day: r.day, name: r.domain, seconds: r.seconds }));
    const { data: rules } = await supabase.from("app_rules").select("pattern, category").eq("company_id", C).eq("kind", kind === "apps" ? "app" : "site");
    const category = (name: string) => (rules ?? []).find((r) => name.toLowerCase().includes(r.pattern.toLowerCase()))?.category ?? "neutral";
    const agg = new Map<string, { seconds: number; days: Set<string> }>();
    for (const r of rows) {
      const k = `${r.user_id}|${r.name}`;
      const cur = agg.get(k) ?? { seconds: 0, days: new Set<string>() };
      cur.seconds += r.seconds;
      cur.days.add(r.day);
      agg.set(k, cur);
    }
    csv = toCsv(
      ["Name", "Username", "Department", kind === "apps" ? "App" : "Website", "Category", "Hours", "Days used"],
      [...agg.entries()]
        .map(([k, v]) => {
          const [uid, name] = k.split("|") as [string, string];
          const m = who.get(uid);
          return [m?.name, m?.username, m?.department, name, category(name), hours(v.seconds), v.days.size];
        })
        .sort((a, b) => String(a[0]).localeCompare(String(b[0])) || Number(b[5]) - Number(a[5])),
    );
  }

  await adminClient().from("audit_log").insert({
    company_id: C, actor_user_id: session.user_id, actor_label: session.full_name ?? session.email ?? "Admin", action: "report.export", target_type: "report", target_id: kind, metadata: { from, to, user: sp.get("user") ?? null },
  });
  const file = `dreampulse-${company.company_slug}-${kind as Kind}-${from}-to-${to}.csv`;
  return new NextResponse(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${file}"`, "cache-control": "no-store" },
  });
}
