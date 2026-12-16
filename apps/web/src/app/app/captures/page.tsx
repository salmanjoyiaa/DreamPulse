import type { Metadata } from "next";
import Link from "next/link";
import { Camera, EyeOff } from "lucide-react";
import { SKIP_REASON_LABEL } from "@dreampulse/config";
import { addDays, dayBounds, hhmm, localDate } from "@dreampulse/core";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { Avatar, Button, EmptyState, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { CaptureCard, PersonFilter } from "./captures-client";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";

export const metadata: Metadata = { title: "Captures" };
const PAGE = 48;

export default async function CapturesPage({ searchParams }: { searchParams: Promise<{ user?: string; date?: string; flagged?: string; before?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/captures");
  const sp = await searchParams;
  const C = company.company_id;
  const tz = company.timezone;
  const today = localDate(Date.now(), tz);
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const user = sp.user && /^[0-9a-f-]{36}$/.test(sp.user) ? sp.user : "";
  const flagged = sp.flagged === "1";
  const { start, end } = dayBounds(date, tz);

  let q = supabase
    .from("captures")
    .select("id, user_id, captured_at, app_name, domain, flagged, flag_reason, skipped_reason, storage_path, expires_at, policy:capture_policies(version)")
    .eq("company_id", C)
    .is("deleted_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("captured_at", { ascending: false })
    .limit(PAGE + 1);
  const before = sp.before && !Number.isNaN(Date.parse(sp.before)) ? new Date(sp.before).toISOString() : null;
  if (before) q = q.lt("captured_at", before);
  if (flagged) q = q.eq("flagged", true);
  else q = q.gte("captured_at", start.toISOString()).lt("captured_at", end.toISOString());
  if (user) q = q.eq("user_id", user);

  const [members, caps, policy] = await Promise.all([
    loadMembers(supabase, C, { tracked: true }),
    q,
    supabase.from("capture_policies").select("version, screenshots_enabled, capture_interval_minutes, retention_days").eq("company_id", C).eq("status", "active").maybeSingle(),
  ]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const avatarOf = new Map(members.map((m) => [m.user_id, m.avatar ?? null]));
  const more = (caps.data ?? []).length > PAGE;
  const list = (caps.data ?? []).slice(0, PAGE);
  // The list above is already limited to this company by row security; sign just those images.
  const paths = list.map((c) => c.storage_path).filter((p): p is string => !!p);
  const signed = paths.length ? ((await adminClient().storage.from(CAPTURES_BUCKET).createSignedUrls(paths, 900)).data ?? []) : [];
  const urlOf = new Map(signed.filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const link = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(user ? { user } : {}), ...(date !== today ? { date } : {}), ...o });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/app/captures${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Captures"
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {policy.data?.screenshots_enabled
              ? `Every ${policy.data.capture_interval_minutes} min from clock-in to clock-out, breaks included · kept ${policy.data.retention_days} days`
              : "Screenshots are off. Turn them on in Tracking settings."}
            {date === today && !flagged ? <RealtimeRefresh companyId={C} minIntervalMs={15_000} /> : null}
          </span>
        }
        actions={<PersonFilter value={user} options={members.map((m) => ({ value: m.user_id, label: m.name }))} />}
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {days.map((d) => (
          <Link key={d} href={link({ date: d === today ? "" : d, flagged: "" })} className={cn("rounded-full border px-3 py-1.5 text-xs", !flagged && d === date ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
            {d === today ? "Today" : fmtDate(d, { weekday: "short", day: "numeric" })}
          </Link>
        ))}
        <Link href={link({ flagged: flagged ? "" : "1" })} className={cn("rounded-full border px-3 py-1.5 text-xs", flagged ? "border-danger/40 bg-danger/10 text-fg" : "border-border text-muted hover:text-fg")}>
          Flagged
        </Link>
        {user ? (
          <Button asChild variant="ghost" size="xs">
            <Link href={link({ user: "" })}>Clear person · {nameOf.get(user)}</Link>
          </Button>
        ) : null}
      </div>
      {list.length === 0 ? (
        <Panel>
          <EmptyState icon={<Camera />} title={flagged ? "No flagged captures" : "No captures for this day"} description={policy.data?.screenshots_enabled ? "Captures appear while people are clocked in on the desktop app." : "Turn on screenshots in Tracking settings."} />
        </Panel>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.id}>
              {c.storage_path ? (
                <CaptureCard
                  capture={{ id: c.id, person: nameOf.get(c.user_id) ?? "Former member", avatar: avatarOf.get(c.user_id) ?? null, url: urlOf.get(c.storage_path) ?? null, time: hhmm(c.captured_at, tz), date: fmtDate(localDate(Date.parse(c.captured_at), tz), { day: "numeric", month: "short" }), app: c.app_name, domain: c.domain, flagged: c.flagged, flagReason: c.flag_reason }}
                />
              ) : (
                <div className="card flex h-full flex-col overflow-hidden">
                  <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 bg-surface-2 text-center text-muted">
                    <EyeOff className="size-5" aria-hidden="true" />
                    <span className="text-xs">{SKIP_REASON_LABEL[c.skipped_reason as keyof typeof SKIP_REASON_LABEL] ?? "Skipped"}</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3.5">
                    <Avatar name={nameOf.get(c.user_id) ?? "?"} size={26} />
                    <span className="truncate text-sm text-fg">{nameOf.get(c.user_id)}</span>
                    <span className="ml-auto text-xs text-muted tabular">{hhmm(c.captured_at, tz)}</span>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {before || more ? (
        <nav className="mt-6 flex justify-center gap-2" aria-label="More captures">
          {before ? (
            <Button asChild variant="secondary" size="sm">
              <Link href={link({ before: "", flagged: flagged ? "1" : "" })}>Back to latest</Link>
            </Button>
          ) : null}
          {more ? (
            <Button asChild variant="secondary" size="sm">
              <Link href={link({ before: list[list.length - 1]!.captured_at, flagged: flagged ? "1" : "" })}>Show older</Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
