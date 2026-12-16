import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { AuthFrame } from "@/components/auth-frame";
import { safeNext } from "@/lib/safe-next";
import { getSession, getSupabase } from "@/lib/session";
import { ConsentForm } from "./consent-form";

export const metadata: Metadata = { title: "Before you start", robots: { index: false } };

export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/welcome/consent");
  const { next } = await searchParams;
  const pending = session.memberships.find((m) => m.role === "employee" && m.monitoring_consent_at === null);
  if (!pending) redirect(safeNext(next, "/me"));

  const { data: policy } = await (await getSupabase())
    .from("capture_policies")
    .select("screenshots_enabled, capture_interval_minutes, retention_days, track_apps, track_websites")
    .eq("company_id", pending.company_id)
    .eq("status", "active")
    .maybeSingle();

  const shared = [
    "When you clock in and out, take breaks, and which project you work on",
    "Whether you are active or idle while clocked in",
    ...(policy?.track_apps !== false ? ["The apps you use and for how long"] : []),
    ...(policy?.track_websites ? ["The website domains you visit (for example docs.google.com)"] : []),
    policy?.screenshots_enabled
      ? `Screenshots of your screen from clock-in to clock-out, every ${policy.capture_interval_minutes} minutes, breaks included, kept for ${policy.retention_days} days`
      : "Screenshots of your screen while you work, if your company turns them on",
  ];

  return (
    <AuthFrame title="Before you start" description={`${pending.company_name} uses DreamPulse to track work time. Here is what is shared with them.`}>
      <ConsentForm company={pending.company_id} companyName={pending.company_name} shared={shared} never={NEVER_COLLECTED.slice(0, 4)} next={safeNext(next, "/me")} />
    </AuthFrame>
  );
}
