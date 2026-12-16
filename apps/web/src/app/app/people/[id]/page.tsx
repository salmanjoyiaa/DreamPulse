import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Laptop } from "lucide-react";
import { addDays, ago, buildSegments, dayBounds, hm, hhmm, localDate, startOfWeek } from "@dreampulse/core";
import { Avatar, Button, Chip, Panel, Pulse, STATUS_TONE } from "@dreampulse/ui";
import { WeekBars } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { toEntry } from "@/lib/data/me";
import { ATTENDANCE_LABEL, LIVE_LABEL, fmtDate, fmtDateTime } from "@/lib/labels";
const fmtDateTimeless = (d: string) => fmtDate(d, { day: "numeric", month: "short", year: "numeric" });
import { requireArea } from "@/lib/session";
import { myAvatar } from "@/lib/avatars";
import { LIVE_TONE } from "@/lib/data/admin";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { ScheduleEditor } from "@/components/admin/schedule-editor";
import { CaptureThumb } from "@/components/capture-thumb";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";
import { adminClient } from "@/lib/supabase/admin";

const WEEK: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];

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

  const [live, entries, week, devices, audit, balances, schedule, shiftList, shots] = await Promise.all([
    supabase.from("live_status").select("status, since").eq("company_id", C).eq("user_id", id).maybeSingle(),
    supabase.from("time_entries").select("kind, started_at, ended_at").eq("company_id", C).eq("user_id", id).lt("started_at", end.toISOString()).or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`).order("started_at"),
    supabase.from("attendance_days").select("*").eq("company_id", C).eq("user_id", id).gte("work_date", weekStart).lte("work_date", addDays(weekStart, 6)).order("work_date"),
    supabase.from("devices").select("*").eq("company_id", C).eq("user_id", id),
    supabase.from("audit_log").select("id, action, actor_label, reason, created_at").eq("company_id", C).eq("subject_user_id", id).order("created_at", { ascending: false }).limit(8),
    supabase.from("leave_balances").select("entitled_days, used_days, type:leave_types(name)").eq("company_id", C).eq("user_id", id).eq("year", Number(today.slice(0, 4))),
    supabase.from("shift_assignments").select("effective_from, effective_to, shift:shifts(*)").eq("company_id", C).eq("user_id", id).lte("effective_from", today).or(`effective_to.is.null,effective_to.gte.${today}`),
    supabase.from("shifts").select("*").eq("company_id", C).eq("is_active", true).order("starts_at"),
    supabase.from("captures").select("id, captured_at, storage_path, app_name, domain").eq("company_id", C).eq("user_id", id).is("deleted_at", null).not("storage_path", "is", null).gte("captured_at", start.toISOString()).order("captured_at", { ascending: false }).limit(6),
  ]);
  const onShifts = (schedule.data ?? []).flatMap((a) => (a.shift ? [{ ...a.shift, since: a.effective_from }] : []));
  const shared = (shiftList.data ?? []).filter((x) => !(x as { personal_for?: string | null }).personal_for);
  const personal = (shiftList.data ?? []).find((x) => (x as { personal_for?: string | null }).personal_for === id) ?? null;
  const current = onShifts[0] ?? null;
  const byDay = new Map<number, (typeof onShifts)[number]>();
  for (const sh of onShifts) for (const wd of sh.weekdays as number[]) if (!byDay.has(wd)) byDay.set(wd, sh);
  const shotPaths = (shots.data ?? []).map((c) => c.storage_path!);
  const signedShots = shotPaths.length ? ((await adminClient().storage.from(CAPTURES_BUCKET).createSignedUrls(shotPaths, 900)).data ?? []) : [];
  const shotUrl = new Map(signedShots.filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl]));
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
      <Panel
        className="mt-5"
        title="Timetable"
        subtitle={current ? `${current.name}${(current as { personal_for?: string | null }).personal_for ? " · own hours" : ""} · since ${fmtDateTimeless(current.since)}` : "No schedule: time is tracked without a daily goal"}
        action={
          <ScheduleEditor
            companyId={C}
            userId={id}
            name={name}
            today={today}
            shifts={shared.map((x) => ({ value: x.id, label: `${x.name} · ${x.starts_at.slice(0, 5)}–${x.ends_at.slice(0, 5)}` }))}
            currentShift={current?.id ?? null}
            personal={personal ? { name: personal.name, starts_at: personal.starts_at.slice(0, 5), ends_at: personal.ends_at.slice(0, 5), break_minutes: personal.break_minutes, weekdays: personal.weekdays as number[] } : null}
          />
        }
      >
        <ul className="grid grid-cols-7 gap-2" aria-label="Working hours by day">
          {WEEK.map(([wd, label]) => {
            const sh = byDay.get(wd);
            return (
              <li key={wd} className={sh ? "rounded-[12px] border border-primary/25 bg-primary/[.06] px-2 py-3 text-center" : "rounded-[12px] border border-border bg-surface-2 px-2 py-3 text-center"}>
                <p className="text-xs text-muted">{label}</p>
                {sh ? (
                  <>
                    <p className="mt-1.5 text-[13px] font-medium text-fg tabular">{sh.starts_at.slice(0, 5)}</p>
                    <p className="text-[13px] text-fg tabular">{sh.ends_at.slice(0, 5)}</p>
                    <p className="mt-1 hidden text-[11px] text-faint sm:block">{sh.break_minutes} min break</p>
                  </>
                ) : (
                  <p className="mt-1.5 text-[13px] text-faint">Off</p>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
      {(shots.data ?? []).length ? (
        <Panel className="mt-5" title="Today’s screenshots" subtitle={<span className="inline-flex items-center gap-2">Newest first <RealtimeRefresh companyId={C} minIntervalMs={15_000} /></span>} action={<Button asChild variant="ghost" size="sm"><Link href={`/app/captures?user=${id}`}>All screenshots</Link></Button>}>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {(shots.data ?? []).map((c) => (
              <li key={c.id} className="min-w-0">
                <CaptureThumb url={shotUrl.get(c.storage_path!) ?? null} skipped={null} alt={`Screenshot of ${name} at ${hhmm(c.captured_at, tz)}`} />
                <p className="mt-1.5 flex justify-between gap-2 text-xs">
                  <span className="text-fg tabular">{hhmm(c.captured_at, tz)}</span>
                  <span className="truncate text-muted">{c.domain ?? c.app_name ?? ""}</span>
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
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
