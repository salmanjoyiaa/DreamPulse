import { NextResponse } from "next/server";
import { toCsv } from "@/lib/csv";
import { requirePlatform } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { supabase } = await requirePlatform("/platform/companies");
  const { data, error } = await supabase.rpc("platform_companies");
  if (error) return NextResponse.json({ error: "Could not load companies." }, { status: 500 });
  const csv = toCsv(
    ["Company", "Code", "Status", "Plan", "Seats used", "Seat limit", "MRR (USD)", "Owner", "Owner email", "Region", "Time zone", "MFA required", "Admins without MFA", "Devices enrolled", "Storage (MB)", "Created"],
    (data ?? []).map((c) => [c.name, c.slug, c.status, c.plan_id, c.seats_used, c.seat_limit, (Number(c.mrr_cents) / 100).toFixed(2), c.owner_name, c.owner_email, c.region, c.timezone, c.require_mfa ? "yes" : "no", c.admins_without_mfa, c.devices_enrolled, (Number(c.storage_bytes) / 1024 ** 2).toFixed(1), c.created_at.slice(0, 10)]),
  );
  return new NextResponse(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="dreampulse-companies-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
