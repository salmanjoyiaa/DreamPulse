import type { Metadata } from "next";
import Link from "next/link";
import { BrandIcon, appLabel } from "@/components/brand-icon";
import { TeamPulse } from "@/components/admin/team-pulse";
import { AppWindow, ArrowRight, CalendarCheck, Clock3, FolderKanban, FileDown, Inbox, UserPlus, UsersRound } from "lucide-react";
import { greeting, hm, localParts, percent, hhmm } from "@dreampulse/core";
import { Avatar, Button, Chip, EmptyState, Panel, Progress, SegmentBar, StatCard, STATUS_TONE } from "@dreampulse/ui";
import { AreaTrend } from "@dreampulse/ui/charts";
import { SetupChecklist } from "@/components/admin/setup-checklist";
import { PageHeader } from "@/components/page-header";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";
import { ReviewButtons } from "@/components/admin/review-buttons";
import { MiniPulse } from "@/components/admin/mini-pulse";
import { LIVE_TONE, loadCompanyToday } from "@/lib/data/admin";
import { loadSetup } from "@/lib/data/setup";
import { adminCounts } from "@/lib/data/admin-counts";
import { CORRECTION_LABEL, LIVE_LABEL, fmtDate } from "@/lib/labels";
import { companyFeatures, requireArea } from "@/lib/session";
import { PayrollTasks } from "@/components/admin/payroll-tasks";
import { loadPayrollTasks } from "@/lib/data/payroll";
import { BirthdaysPanel } from "@/components/birthdays";
import { LatestCaptures, type LatestCapture } from "@/components/admin/latest-captures";
import { loadBirthdays } from "@/lib/data/birthdays";
import { adminClient } from "@/lib/supabase/admin";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { dayBounds, localDate } from "@dreampulse/core";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const { session, supabase, company } = await requireArea("app");
  const d = await loadCompanyToday(supabase, company);
  const C = company.company_id;
  const { start: dayStart } = dayBounds(localDate(Date.now(), company.timezone), company.timezone);
  const [leave, corrections, birthdays, shots, policy, features] = await Promise.all([
    supabase.from("leave_requests").select("id, user_id, starts_on, ends_on, days, type:leave_types(name)").eq("company_id", C).eq("status", "pending").order("created_at").limit(4),
    supabase.from("time_corrections").select("id, user_id, kind, work_date, minutes").eq("company_id", C).eq("status", "pending").order("created_at").limit(4),
    loadBirthdays(supabase, C, 7),
    supabase.from("captures").select("user_id, captured_at, storage_path, app_name, domain").eq("company_id", C).is("deleted_at", null).not("storage_path", "is", null).gte("captured_at", dayStart.toISOString()).order("captured_at", { ascending: false }).limit(400),
    supabase.from("capture_policies").select("screenshots_enabled, capture_interval_minutes").eq("company_id", C).eq("status", "active").maybeSingle(),
    companyFeatures(C),
  ]);
  // Newest screenshot per person today; the list is already limited to this company by row security.
  const newest = new Map<string, { at: string; path: string; app: string | null; domain: string | null; count: number }>();
  for (const c of shots.data ?? []) {
    const cur = newest.get(c.user_id);
    if (cur) cur.count += 1;
    else newest.set(c.user_id, { at: c.captured_at, path: c.storage_path!, app: c.app_name, domain: c.domain, count: 1 });
  }
  const shotPaths = [...newest.values()].map((n) => n.path);
  const signedShots = shotPaths.length ? ((await adminClient().storage.from(CAPTURES_BUCKET).createSignedUrls(shotPaths, 900)).data ?? []) : [];
  const shotUrl = new Map(signedShots.filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl]));
  const nameOf = new Map(d.members.map((m) => [m.user_id, m.name]));
  const photoOf = new Map(d.members.map((m) => [m.user_id, m.avatar]));
  const approvals = [
    ...(leave.data ?? []).map((r) => ({ id: r.id, uid: r.user_id, kind: "leave" as const, who: nameOf.get(r.user_id) ?? "Someone", what: `${r.type?.name ?? "Leave"} · ${fmtDate(r.starts_on)}${r.ends_on !== r.starts_on ? `–${fmtDate(r.ends_on)}` : ""}`, label: "Leave" })),
    ...(corrections.data ?? []).map((r) => ({ id: r.id, uid: r.user_id, kind: "correction" as const, who: nameOf.get(r.user_id) ?? "Someone", what: `${CORRECTION_LABEL[r.kind]} · ${fmtDate(r.work_date)}${r.minutes ? ` · ${r.minutes} min` : ""}`, label: "Correction" })),
  ].slice(0, 5);
  const setup = await loadSetup(supabase, C);
  const payroll = features.has("payroll") ? await loadPayrollTasks(supabase, C, company.timezone) : [];
  const late = d.totals.arrived - d.totals.onTime;
  const loggedPct = percent(d.totals.logged, d.totals.work);
  const pendingTotal = (await adminCounts(supabase, C)).approvals;
  const total = d.roster.length;
  const hour = localParts(d.now, d.tz).hour;
  const first = session.full_name.split(" ")[0];
  const nowLabel = hhmm(d.now, d.tz);
  const nowSlot = d.coverage.filter((c) => c.clockedIn !== null).at(-1)?.label;
  const latest: LatestCapture[] = [...newest.entries()].map(([uid, n]) => ({ userId: uid, name: nameOf.get(uid) ?? "Former member", avatar: photoOf.get(uid) ?? null, url: shotUrl.get(n.path) ?? null, at: n.at, app: n.app, domain: n.domain, count: n.count })).sort((a, b) => a.name.localeCompare(b.name));
  const roster = [...d.roster].sort((a, b) => {
    const order = ["working", "on_break", "auto_break", "idle", "not_started", "on_leave", "offline"];
    return order.indexOf(a.live?.status ?? "not_started") - order.indexOf(b.live?.status ?? "not_started") || a.name.localeCompare(b.name);
  });

  return (
    <>
      <PageHeader
        title={`${greeting(hour)}, ${first}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {company.company_name} · {total} {total === 1 ? "employee" : "employees"} · {nowLabel} local time <RealtimeRefresh companyId={C} />
          </span>
        }
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/app/reports">
                <FileDown /> Reports
              </Link>
            </Button>
            <Button asChild>
              <Link href="/app/people?new=1">
                <UserPlus /> Add employee
              </Link>
            </Button>
          </>
        }
      />

      {setup ? <SetupChecklist steps={setup} /> : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-3 lg:grid-cols-3 xl:grid-cols-5 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="On shift" value={d.totals.onShift} suffix={`of ${total}`} icon={<UsersRound />} note={`${d.counts.working ?? 0} working now`} tone={d.counts.working ? "up" : "muted"} />
        <StatCard label="On-time arrivals" value={d.totals.arrived ? `${percent(d.totals.onTime, d.totals.arrived)}%` : "—"} icon={<Clock3 />} note={d.totals.arrived ? (late ? `${late} of ${d.totals.arrived} late` : "Everyone on time") : "Nobody due yet"} tone={late > 2 || (late > 0 && late * 5 > d.totals.arrived) ? "warn" : d.totals.arrived ? "up" : "muted"} />
        <StatCard label="Net hours today" value={hm(d.totals.work, { short: true })} icon={<CalendarCheck />} note="Breaks excluded" />
        <StatCard label="Logged to projects" value={d.totals.work ? `${loggedPct}%` : "—"} icon={<FolderKanban />} note={d.totals.work ? d.totals.work - d.totals.logged < 60 ? "Everything assigned" : `${hm(d.totals.work - d.totals.logged, { short: true })} unassigned` : "No time yet"} tone={d.totals.work && loggedPct < 85 ? "warn" : "muted"} />
        <StatCard label="Pending approvals" value={pendingTotal} icon={<Inbox />} note={pendingTotal ? "Waiting for you" : "All clear"} tone={pendingTotal ? "warn" : "muted"} className="sm:col-span-2 lg:col-span-1" />
      </div>

      <PayrollTasks className="mt-4" tasks={payroll} />
      <BirthdaysPanel className="mt-4" list={birthdays.list} me={session.user_id} admin />

      <div className="mt-4">
        <TeamPulse roster={d.roster} now={d.now} />
      </div>

      {features.has("screenshots") ? <LatestCaptures className="mt-4" items={latest} tz={d.tz} interval={policy.data?.capture_interval_minutes ?? null} on={!!policy.data?.screenshots_enabled} /> : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.75fr_1fr]">
        <Panel title="Attendance and coverage" subtitle="Clocked in versus scheduled, every 30 minutes" action={<span className="hidden items-center gap-4 text-xs text-muted sm:flex"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" />Clocked in</span><span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-[#8b8b94]" />Scheduled</span></span>}>
          <AreaTrend data={d.coverage} x="label" y="clockedIn" yName="Clocked in" compare="scheduled" compareName="Scheduled" nowX={nowSlot} height={290} ariaLabel="People clocked in compared with people scheduled through the day" />
        </Panel>
        <Panel title="Approvals" subtitle={pendingTotal ? `${pendingTotal} waiting` : "Nothing waiting"} action={<Button asChild variant="ghost" size="sm"><Link href="/app/approvals">Open queue <ArrowRight /></Link></Button>}>
          {approvals.length === 0 ? (
            <EmptyState icon={<Inbox />} title="You are all caught up" description="New leave and time corrections show up here." />
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {approvals.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[.035]">
                  <Avatar name={a.who} src={photoOf.get(a.uid)} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-fg">{a.who}</p>
                    <p className="truncate text-xs text-muted" title={a.what}>{a.what}</p>
                  </div>
                  <ReviewButtons kind={a.kind} id={a.id} compact who={a.who} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.75fr_1fr]">
        <Panel title="Live roster" subtitle="Today’s pulse for each person" action={<Button asChild variant="ghost" size="sm"><Link href="/app/live">Live board <ArrowRight /></Link></Button>} bodyClassName="-mx-5 -mb-5 overflow-x-auto">
          <table className="w-full min-w-[660px] text-[13.5px]">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-2.5 font-normal">Person</th>
                <th scope="col" className="px-3 py-2.5 font-normal">Status</th>
                <th scope="col" className="px-3 py-2.5 font-normal">Today</th>
                <th scope="col" className="px-3 py-2.5 text-right font-normal">Worked</th>
                <th scope="col" className="px-5 py-2.5 font-normal">Project</th>
              </tr>
            </thead>
            <tbody>
              {roster.slice(0, 10).map((r) => {
                const s = r.live?.status ?? "not_started";
                return (
                  <tr key={r.user_id} className="border-b border-border last:border-0">
                    <td className="px-5 py-2.5">
                      <Link href={`/app/people/${r.user_id}`} className="group flex items-center gap-3">
                        <Avatar name={r.name} src={r.avatar} size={32} presence={LIVE_TONE[s]} />
                        <span className="min-w-0">
                          <span className="block max-w-[150px] truncate font-medium text-fg transition-colors group-hover:text-primary">{r.name}</span>
                          <span className="block max-w-[150px] truncate text-xs text-muted">{r.department ?? r.title}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Chip tone={STATUS_TONE[s] ?? "neutral"}>{LIVE_LABEL[s] ?? s}</Chip>
                      {r.late > 0 ? <span className="mt-1 block text-[11.5px] text-[#ff8fae]">{r.late < 60 ? `${r.late} min` : hm(r.late * 60)} late</span> : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <MiniPulse segments={r.segments} windowStart={d.windowStart} windowEnd={d.windowEnd} now={d.now} width={150} />
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap text-fg tabular">{hm(r.work)}</td>
                    <td className="px-5 py-2.5 text-muted">
                      <span className="block max-w-[130px] truncate" title={r.project ?? undefined}>{r.project ?? (s === "working" ? <span className="text-accent">Unassigned</span> : "—")}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {roster.length > 10 ? (
            <Link href="/app/live" className="block border-t border-border px-5 py-2.5 text-center text-[13px] text-muted transition-colors hover:bg-white/[.03] hover:text-fg">
              Show all {roster.length} people
            </Link>
          ) : null}
        </Panel>
        <div className="space-y-4">
          <Panel title="Project utilization" subtitle="Today" action={<Button asChild variant="ghost" size="sm"><Link href="/app/projects">Projects <ArrowRight /></Link></Button>}>
            {d.projects.length === 0 ? (
              <EmptyState icon={<FolderKanban />} title="No time logged yet today" className="py-8" />
            ) : (
              <>
                <div className="mb-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of today’s time by project">
                  {d.projects.map((p) => (
                    <span key={p.name} className="rounded-[2px]" style={{ width: `${percent(p.seconds, d.totals.work)}%`, background: p.id ? p.color : "#55555e" }} />
                  ))}
                </div>
                <ul className="space-y-2 text-[13.5px]">
                  {d.projects.slice(0, 7).map((p) => (
                    <li key={p.name} className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2.5 text-muted">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: p.id ? p.color : "#55555e" }} aria-hidden="true" />
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className="shrink-0 text-fg tabular">{hm(p.seconds)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
          <Panel title="Department coverage" subtitle="Working now, one block per person">
            <ul className="space-y-3.5">
              {d.departments.map((dep) => (
                <li key={dep.name}>
                  <div className="mb-1.5 flex justify-between text-[13.5px]">
                    <span className="text-fg">{dep.name}</span>
                    <span className="text-muted tabular">
                      {dep.working} of {dep.total}
                    </span>
                  </div>
                  <SegmentBar filled={dep.working} total={dep.total} label={`${dep.working} of ${dep.total} working in ${dep.name}`} />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel className="mt-4" title="Top applications" subtitle="Today, across the company" action={<Button asChild variant="ghost" size="sm"><Link href="/app/activity">Activity <ArrowRight /></Link></Button>}>
        {d.apps.length === 0 ? (
          <EmptyState icon={<AppWindow />} title="No application data today" description="It appears once someone works with the desktop app. App tracking may also be off in your policy." className="py-8" />
        ) : (
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {d.apps.map((a) => (
              <li key={a.name} className="flex items-center gap-3">
                <BrandIcon name={a.name} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex justify-between gap-2 text-[13.5px]">
                    <span className="truncate text-fg">{appLabel(a.name)}</span>
                    <span className="text-muted tabular">{hm(a.seconds)}</span>
                  </div>
                  <Progress value={a.seconds} max={d.apps[0]!.seconds} label={`${a.name} time`} height={4} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <p className="mt-6 text-xs text-faint">Interaction data is a signal for coverage, never a score. DreamPulse does not rank people.</p>
    </>
  );
}
