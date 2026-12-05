import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PulseRow } from "./mock";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

const dreampulseDb = { schema: "dreampulse" as const };

export type DreampulseServerClient = SupabaseClient<any, "dreampulse", any>;

function looksLikeSupabaseKey(key: string | undefined | null): key is string {
  if (!key) return false;
  return key.startsWith("eyJ") || key.startsWith("sb_");
}

export function getSupabaseServerClient(): DreampulseServerClient | null {
  if (!url) return null;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = looksLikeSupabaseKey(service)
    ? service
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!looksLikeSupabaseKey(key)) return null;
  return createClient(url, key, {
    db: dreampulseDb,
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Admin mutations require the service role key (no anon fallback). */
export function getSupabaseServiceRoleClient(): DreampulseServerClient | null {
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !looksLikeSupabaseKey(service)) return null;
  return createClient(url, service, {
    db: dreampulseDb,
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function serviceRoleConfigError() {
  return {
    error: "service_unavailable" as const,
    message:
      "SUPABASE_SERVICE_ROLE_KEY is not configured. Admin APIs require the service role key in apps/web/.env.local.",
  };
}

export async function readLiveStatusCounts(
  client: DreampulseServerClient,
): Promise<{ onLeave: number } | null> {
  const { data, error } = await client
    .from("member_live_status")
    .select("status");
  if (error || !data) return null;
  const onLeave = data.filter((r) => r.status === "on_leave").length;
  return { onLeave };
}

type MembershipEmbed = {
  role: string;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

type LiveStatusRow = {
  membership_id: string;
  status: string;
  last_pulse_at: string | null;
  organization_memberships: MembershipEmbed | MembershipEmbed[] | null;
  projects: { name: string } | { name: string }[] | null;
};

function firstOrSelf<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapDbStatus(status: string): PulseRow["status"] {
  switch (status) {
    case "on_break":
      return "on_break";
    case "auto_break":
      return "auto_break";
    case "stale":
      return "auto_break";
    case "offline":
    case "on_leave":
      return "offline";
    case "working":
    default:
      return "working";
  }
}

export async function readPulsesFromSupabase(): Promise<PulseRow[] | null> {
  const client = getSupabaseServerClient();
  if (!client) return null;

  // Prefer public RPC (works without exposing custom schema in API settings)
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = looksLikeSupabaseKey(service)
    ? service
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!looksLikeSupabaseKey(publicKey)) return null;
  const publicClient = createClient(url!, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: rpcData, error: rpcError } = await publicClient.rpc("dp_live_board");

  if (!rpcError && Array.isArray(rpcData) && rpcData.length) {
    return rpcData.map((row: {
      membership_id: string;
      status: string;
      full_name: string;
      role?: string;
      project_name?: string | null;
    }) => ({
      id: row.membership_id,
      name: row.full_name?.trim() || "Unknown member",
      role: row.role,
      status: mapDbStatus(row.status),
      project: row.project_name ?? "Unassigned",
      netToday: "--",
    })) satisfies PulseRow[];
  }

  const { data, error } = await client
    .from("member_live_status")
    .select(
      `
      membership_id,
      status,
      last_pulse_at,
      organization_memberships (
        role,
        profiles ( full_name )
      ),
      projects ( name )
    `,
    )
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error || !data?.length) return null;

  const mapped = (data as unknown as LiveStatusRow[]).map((row) => {
    const membership = firstOrSelf(row.organization_memberships);
    const profile = firstOrSelf(membership?.profiles ?? null);
    const name = profile?.full_name?.trim() || "Unknown member";
    const role = membership?.role;
    const projectRow = firstOrSelf(row.projects);
    return {
      id: row.membership_id,
      name,
      role,
      status: mapDbStatus(row.status),
      project: projectRow?.name ?? "Unassigned",
      netToday: "--",
    } satisfies PulseRow;
  });

  return mapped;
}

const DEFAULT_PULSE_SERIES = [4, 18, 30, 34, 33, 31, 12];

export function demoPulseSeries(bucketCount = 7): number[] {
  return DEFAULT_PULSE_SERIES.slice(0, bucketCount);
}

export async function readPulseSeriesFromSupabase(
  bucketCount = 7,
): Promise<number[] | null> {
  const client = getSupabaseServerClient();
  if (!client) return null;

  const spanMs = bucketCount * 60 * 60 * 1000;
  const start = new Date(Date.now() - spanMs);

  const { data, error } = await client
    .from("realtime_pulses")
    .select("membership_id, status, pulse_at")
    .gte("pulse_at", start.toISOString())
    .order("pulse_at", { ascending: true });

  if (error || !data?.length) return null;

  const counts = new Array(bucketCount).fill(0) as number[];
  const startMs = start.getTime();
  const endMs = Date.now();

  for (const row of data) {
    if (row.status !== "working") continue;
    const t = new Date(row.pulse_at as string).getTime();
    if (t < startMs || t > endMs) continue;
    const idx = Math.min(
      bucketCount - 1,
      Math.floor(((t - startMs) / (endMs - startMs)) * bucketCount),
    );
    counts[idx] += 1;
  }

  if (counts.every((c) => c === 0)) return null;
  return counts;
}