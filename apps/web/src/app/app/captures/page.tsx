import type { Metadata } from "next";
import Link from "next/link";
import { Camera, EyeOff, ShieldCheck } from "lucide-react";
import { SKIP_REASON_LABEL } from "@dreampulse/config";
import { addDays, dayBounds, hhmm, localDate } from "@dreampulse/core";
import { Avatar, Button, EmptyState, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { CaptureCard, PersonFilter } from "./captures-client";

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
    .select("id, user_id, captured_at, app_name, domain, flagged, flag_reason, skipped_reason, storage_path, expires_at, policy:capture_policies(version, blur_by_default)")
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
    loadMembers(supabase, C),
    q,
    supabase.from("capture_policies").select("version, screenshots_enabled, capture_interval_minutes, retention_days, blur_by_default").eq("company_id", C).eq("status", "active").maybeSingle(),
  ]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const more = (caps.data ?? []).length > PAGE;
  const list = (caps.data ?? []).slice(0, PAGE);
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
          policy.data?.screenshots_enabled
            ? `Every ${policy.data.capture_interval_minutes} min inside the work window · kept ${policy.data.retention_days} days · policy v${policy.data.version}`
            : "Screenshots are off in the active policy"
        }
        actions={<PersonFilter value={user} options={members.map((m) => ({ value: m.user_id, label: m.name }))} />}
      />
      <div className="mb-5 flex items-start gap-3 rounded-[14px] border border-border bg-surface-2/70 px-5 py-4 text-sm">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <p className="text-muted">
          Captures stay blurred. Opening one asks for a reason, records it in the audit log, and the employee can see who looked and why. Private and incognito windows are never captured.
        </p>
      </div>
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
          <EmptyState icon={<Camera />} title={flagged ? "No flagged captures" : "No captures for this day"} description={policy.data?.screenshots_enabled ? "Captures appear while people are clocked in on the desktop app." : "Turn on screenshots in Policies. DreamPulse reviews the change before it applies."} />
        </Panel>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.id}>
              {c.storage_path ? (
                <CaptureCard
                  capture={{ id: c.id, person: nameOf.get(c.user_id) ?? "Former member", time: hhmm(c.captured_at, tz), date: fmtDate(localDate(Date.parse(c.captured_at), tz), { day: "numeric", month: "short" }), app: c.app_name, domain: c.domain, flagged: c.flagged, flagReason: c.flag_reason, version: c.policy?.version ?? null }}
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
