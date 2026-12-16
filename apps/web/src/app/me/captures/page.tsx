import type { Metadata } from "next";
import Link from "next/link";
import { Camera } from "lucide-react";
import { addDays, dayBounds, hhmm, localDate } from "@dreampulse/core";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { Button, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { CaptureThumb } from "@/components/capture-thumb";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { DeleteCaptureRequest } from "./delete-request";

export const metadata: Metadata = { title: "My captures" };

export default async function MyCapturesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { session, supabase, company } = await requireArea("me", "/me/captures");
  const tz = company.timezone;
  const today = localDate(Date.now(), tz);
  const sp = await searchParams;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const { start, end } = dayBounds(date, tz);
  const C = company.company_id;

  const [policy, caps, pending] = await Promise.all([
    supabase.from("capture_policies").select("screenshots_enabled, capture_interval_minutes, retention_days").eq("company_id", C).eq("status", "active").maybeSingle(),
    supabase
      .from("captures")
      .select("id, captured_at, storage_path, skipped_reason, app_name, domain, flagged, project:projects(name)")
      .eq("company_id", C)
      .eq("user_id", session.user_id)
      .is("deleted_at", null)
      .gte("captured_at", start.toISOString())
      .lt("captured_at", end.toISOString())
      .order("captured_at", { ascending: false }),
    supabase.from("privacy_requests").select("capture_id").eq("user_id", session.user_id).eq("kind", "capture_delete").eq("status", "pending"),
  ]);

  const rows = caps.data ?? [];
  const paths = rows.map((r) => r.storage_path).filter((p): p is string => !!p);
  const signed = paths.length ? ((await supabase.storage.from(CAPTURES_BUCKET).createSignedUrls(paths, 300)).data ?? []) : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const pendingIds = new Set((pending.data ?? []).map((p) => p.capture_id));
  const days = Array.from({ length: policy.data?.retention_days ?? 7 }, (_, i) => addDays(today, -i));

  return (
    <>
      <PageHeader
        title="My captures"
        description={
          policy.data?.screenshots_enabled
            ? `At clock-in, clock-out and every ${policy.data.capture_interval_minutes} min while you work · deleted after ${policy.data.retention_days} days · only you and your company’s admins can see them`
            : "Screen captures are off for your company"
        }
      />
      <nav aria-label="Pick a day" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {days.map((d) => (
          <Button key={d} asChild size="sm" variant={d === date ? "primary" : "secondary"}>
            <Link href={`/me/captures?date=${d}`} aria-current={d === date ? "date" : undefined}>
              {d === today ? "Today" : fmtDate(d, { weekday: "short", day: "numeric" })}
            </Link>
          </Button>
        ))}
      </nav>

        <Panel title={`${rows.length} capture${rows.length === 1 ? "" : "s"}`} subtitle={fmtDate(date, { weekday: "long", day: "numeric", month: "long" })}>
          {rows.length === 0 ? (
            <EmptyState
              icon={<Camera />}
              title="No captures on this day"
              description={policy.data?.screenshots_enabled ? "Captures happen only while you are clocked in and working." : "Your company does not take screen captures."}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-4">
              {rows.map((c) => (
                <li key={c.id} className="min-w-0">
                  <CaptureThumb url={c.storage_path ? (urlOf.get(c.storage_path) ?? null) : null} skipped={c.skipped_reason} alt={`Capture at ${hhmm(c.captured_at, tz)}`} />
                  <div className="mt-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-fg tabular">{hhmm(c.captured_at, tz)}</p>
                      <p className="truncate text-xs text-muted">{c.skipped_reason ? "Skipped" : [c.app_name, c.domain].filter(Boolean).join(" · ") || c.project?.name || "—"}</p>
                    </div>
                    {c.flagged ? <Chip tone="warning">Flagged</Chip> : null}
                  </div>
                  {c.storage_path ? <DeleteCaptureRequest companyId={C} captureId={c.id} pending={pendingIds.has(c.id)} /> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
    </>
  );
}
