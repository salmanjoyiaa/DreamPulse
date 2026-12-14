import "server-only";
import { cache } from "react";
import type { DreamPulseClient } from "@dreampulse/db";

/** Queue sizes for the admin sidebar and notifications. One round of head counts. */
export const adminCounts = cache(async (sb: DreamPulseClient, companyId: string) => {
  const head = { count: "exact" as const, head: true };
  const [members, leave, corrections, swaps, privacy, devices, policy] = await Promise.all([
    sb.from("memberships").select("id", head).eq("company_id", companyId).eq("status", "active"),
    sb.from("leave_requests").select("id", head).eq("company_id", companyId).eq("status", "pending"),
    sb.from("time_corrections").select("id", head).eq("company_id", companyId).eq("status", "pending"),
    sb.from("shift_swaps").select("id", head).eq("company_id", companyId).eq("status", "pending"),
    sb.from("privacy_requests").select("id", head).eq("company_id", companyId).eq("status", "pending"),
    sb.from("devices").select("id", head).eq("company_id", companyId).eq("status", "pending"),
    sb.from("capture_policies").select("version, status").eq("company_id", companyId).in("status", ["pending_approval", "rejected"]).order("version", { ascending: false }).limit(1),
  ]);
  return {
    members: members.count ?? 0,
    leave: leave.count ?? 0,
    corrections: corrections.count ?? 0,
    swaps: swaps.count ?? 0,
    privacy: privacy.count ?? 0,
    devices: devices.count ?? 0,
    approvals: (leave.count ?? 0) + (corrections.count ?? 0) + (swaps.count ?? 0) + (privacy.count ?? 0),
    policy: policy.data?.[0] ?? null,
  };
});
