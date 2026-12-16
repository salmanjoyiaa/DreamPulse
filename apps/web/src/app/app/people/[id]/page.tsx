import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Laptop } from "lucide-react";
import { addDays, ago, buildSegments, dayBounds, hm, hhmm, localDate, startOfWeek } from "@dreampulse/core";
import { Avatar, Button, Chip, Panel, Pulse, STATUS_TONE } from "@dreampulse/ui";
import { WeekBars } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { toEntry } from "@/lib/data/me";
import { ATTENDANCE_LABEL, LIVE_LABEL, fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { myAvatar } from "@/lib/avatars";
import { LIVE_TONE } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Member" };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, company } = await requireArea("app", `/app/people/${id}`);
  const C = company.company_id;
  const tz = company.timezone;
  const now = Date.now();
  const today = localDate(now, tz);
  const weekStart = startOfWeek(today);
  const { start, end } = dayBounds(today, tz);

  const { data: m } = await supabase
    .from("memberships")
    .select("user_id, username, role, is_owner, title, status, joined_at, department:departments(name), profile:profiles(full_name, email, phone, avatar_path)")
    .eq("company_id", C)
    .eq("user_id", id)
    .maybeSingle();
  if (!m) notFound();
  const name = m.profile?.full_name ?? m.username;
  const photo = await myAvatar(supabase, m.profile?.avatar_path);

  const [live, entries, week, devices, audit, balances] = await Promise.all([
    supabase.from("live_status").select("status, since").eq("company_id", C).eq("user_id", id).maybeSingle(),
    supabase.from("time_entries").select("kind, started_at, ended_at").eq("company_id", C).eq("user_id", id).lt("started_at", end.toISOString()).or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`).order("started_at"),
    supabase.from("attendance_days").select("*").eq("company_id", C).eq("user_id", id).gte("work_date", weekStart).lte("work_date", addDays(weekStart, 6)).order("work_date"),
    supabase.from("devices").select("*").eq("company_id", C).eq("user_id", id),
    supabase.from("audit_log").select("id, action, actor_label, reason, created_at").eq("company_id", C).eq("subject_user_id", id).order("created_at", { ascending: false }).limit(8),
    supabase.from("leave_balances").select("entitled_days, used_days, type:leave_types(name)").eq("company_id", C).eq("user_id", id).eq("year", Number(today.slice(0, 4))),
  ]);
  const es = (entries.data ?? []).map(toEntry);
  const ws = Math.min(es[0]?.start ?? start.getTime() + 8 * 3600_000, start.getTime() + 8 * 3600_000) - 30 * 60_000;
  const we = Math.max(ws + 10 * 3600_000, now + 30 * 60_000);
  const s = live.data?.status ?? "not_started";
  const days = new Map((week.data ?? []).map((d) => [d.work_date, d]));
  const todayRow = days.get(today);
  const tracked = m.role !== "admin";

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/app/people">
          <ArrowLeft /> People
        </Link>
      </Button>
      <PageHeader
        title={
          <span className="flex items-center gap-4">
            <Avatar name={name} src={photo} size={56} presence={m.status === "active" && tracked ? LIVE_TONE[live.data?.status ?? "not_started"] : null} />
            {name}
          </span>
        }
        description={[m.title, m.department?.name, `@${m.username}`, m.profile?.email, m.profile?.phone].filter(Boolean).join(" · ")}
        actions={
          <>
            {m.is_owner ? <Chip tone="primary">Owner</Chip> : m.role === "admin" ? <Chip tone="primary">Admin</Chip> : null}
            {m.status !== "active" ? <Chip tone="neutral">Deactivated</Chip> : !tracked ? null : <Chip tone={STATUS_TONE[s] ?? "neutral"}>{LIVE_LABEL[s] ?? s}</Chip>}
            {tracked ? (
              <>
                <Button asChild variant="secondary">
                  <Link href={`/app/captures?user=${id}`}>Captures</Link>
                </Button>
                <Button asChild variant="secondary">
                  <a href={`/api/export/leave?user=${id}&from=${addDays(today, -365)}`} download>
                    <Download /> Leave record
                  </a>
                </Button>
              </>
            ) : null}
          </>
        }
      />
      {!tracked ? (
        <Panel title="Admin account">
          <p className="max-w-[65ch] text-sm text-muted">Admins manage the company and do not clock in, so there is no attendance, activity or screenshot data for {name}. Change their role to Employee under People to track their time.</p>
        </Panel>
      ) : (
        <>
      <Panel title="Today" subtitle={todayRow ? `${hm(todayRow.work_seconds)} worked · ${ATTENDANCE_LABEL[todayRow.status] ?? todayRow.status}${todayRow.late_minutes ? ` · ${todayRow.late_minutes} min late` : ""}` : "No time tracked today"}>
        <Pulse segments={buildSegments(es, ws, we, now)} windowStart={ws} windowEnd={we} now={now} height={84} showAxis axisLabels={Array.from({ length: 6 }, (_, i) => { const at = ws + ((we - ws) / 5) * i; return { at, label: hhmm(at, tz) }; })} label={`${name}’s activity today`} />
      </Panel>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="This week" subtitle={`${hm((week.data ?? []).reduce((a, d) => a + d.work_seconds, 0))} worked`}>
          <WeekBars data={Array.from({ length: 7 }, (_, i) => { const d = addDays(weekStart, i); return { label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]!, hours: Math.round(((days.get(d)?.work_seconds ?? 0) / 3600) * 10) / 10 }; })} highlight={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][(new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7]} ariaLabel={`${name}’s hours this week`} />
        </Panel>
        <div className="space-y-5">
          <Panel title="Devices">
            {(devices.data ?? []).length === 0 ? (
              <p className="text-sm text-muted">No devices enrolled.</p>
            ) : (
              <ul className="space-y-3">
                {(devices.data ?? []).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2.5 text-fg">
                      <Laptop className="size-4 text-muted" aria-hidden="true" /> {d.name}
                    </span>
                    <span className="text-xs text-muted">{d.status === "active" ? (d.last_heartbeat_at ? `seen ${ago(Date.parse(d.last_heartbeat_at), now)}` : "never seen") : d.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Leave balances">
            <ul className="space-y-2 text-sm">
              {(balances.data ?? []).map((b, i) => (
                <li key={i} className="flex justify-between">
                  <span className="text-muted">{b.type?.name}</span>
                  <span className="text-fg tabular">
                    {Number(b.entitled_days) - Number(b.used_days)} of {Number(b.entitled_days)} left
                  </span>
                </li>
              ))}
              {(balances.data ?? []).length === 0 ? <li className="text-muted">No balances set.</li> : null}
            </ul>
          </Panel>
        </div>
      </div>
        </>
      )}
      <Panel title="Recent activity on this person" subtitle="From the audit log" className="mt-5">
        {(audit.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">Nothing recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(audit.data ?? []).map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-fg">
                  {a.actor_label} <span className="font-mono text-xs text-muted">{a.action}</span>
                  {a.reason ? <span className="text-muted"> · “{a.reason}”</span> : null}
                </span>
                <span className="text-xs text-faint">{fmtDateTime(a.created_at, tz)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
