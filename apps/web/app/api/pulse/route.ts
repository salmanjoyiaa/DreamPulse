import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { DREAMPULSE_ORG_ID } from "../../_lib/constants";
import {
  getSupabaseServerClient,
  readLiveStatusCounts,
  readPulseSeriesFromSupabase,
  readPulsesFromSupabase,
} from "../../_lib/supabase-server";

const PULSE_BUCKETS = 7;

type PulseBody = {
  type?: string;
  event?: string;
  status?: string;
  project?: string;
  clientId?: string;
  orgId?: string;
  source?: string;
  action?: string;
  timerSeconds?: number;
  idleSeconds?: number;
};

function mapStatus(raw: string | undefined): "working" | "on_break" | "auto_break" | "offline" {
  switch (raw) {
    case "manual_break":
    case "on_break":
    case "pause":
    case "break":
      return "on_break";
    case "auto_break":
      return "auto_break";
    case "clocked_out":
    case "offline":
      return "offline";
    default:
      return "working";
  }
}

function mapAction(body: PulseBody): string | null {
  const event = body.event || body.action || "";
  if (event === "clock_in") return "clock_in";
  if (event === "clock_out" || body.status === "clocked_out") return "clock_out";
  if (event === "auto_break") return "auto_break";
  if (event === "auto_resume" || event === "resume") return "resume";
  if (event === "pause" || event === "break" || event === "action") {
    if (body.action === "pause" || body.action === "break") return "pause";
    if (body.action === "resume") return "resume";
    if (body.action === "clock_out") return "clock_out";
    if (body.action === "clock_in") return "clock_in";
  }
  return null;
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as PulseBody;
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return NextResponse.json({ error: "unauthorized", reason: "missing_bearer_token" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });
  }

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser(token);

  if (userError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: membership } = await userClient
    .schema("dreampulse")
    .from("organization_memberships")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  const orgId = body.orgId || membership?.organization_id || DREAMPULSE_ORG_ID;
  const status = mapStatus(body.status);
  const source =
    body.source === "desktop_event" || body.type === "event"
      ? "desktop_event"
      : "desktop_heartbeat";

  const action = mapAction(body);
  let attendance: unknown = null;

  if (action === "clock_in") {
    const { data, error } = await userClient.rpc("dp_clock_in", {
      p_org_id: orgId,
      p_device_id: null,
    });
    attendance = error ? { error: error.message } : { sessionId: data };
  } else if (action && action !== "clock_in") {
    const { data, error } = await userClient.rpc("dp_transition_attendance", {
      p_org_id: orgId,
      p_action: action === "pause" ? "pause" : action,
      p_project_id: null,
    });
    attendance = error ? { error: error.message } : data;
  }

  const { data: pulseId, error: pulseError } = await userClient.rpc("dp_push_pulse", {
    p_org_id: orgId,
    p_status: status,
    p_source: source,
    p_interaction_pct: null,
    p_project_id: null,
  });

  if (pulseError) {
    return NextResponse.json(
      { accepted: false, error: pulseError.message, attendance },
      { status: 400 },
    );
  }

  return NextResponse.json({
    accepted: true,
    mode: "supabase",
    pulseId,
    status,
    attendance,
    userId: user.id,
    receivedAt: new Date().toISOString(),
  });
}

export async function GET() {
  const supabasePulses = await readPulsesFromSupabase();
  if (!supabasePulses) {
    return NextResponse.json(
      { error: "live_board_unavailable", members: [], pulseSeries: [], summary: {} },
      { status: 503 },
    );
  }

  const pulseSeries = (await readPulseSeriesFromSupabase(PULSE_BUCKETS)) || [];

  const totals = {
    working: supabasePulses.filter((p) => p.status === "working").length,
    onBreak: supabasePulses.filter((p) => p.status === "on_break").length,
    autoBreak: supabasePulses.filter((p) => p.status === "auto_break").length,
    offline: supabasePulses.filter((p) => p.status === "offline").length,
  };

  const client = getSupabaseServerClient();
  const counts = client ? await readLiveStatusCounts(client) : null;

  return NextResponse.json({
    source: "supabase",
    updatedAt: new Date().toISOString(),
    summary: {
      ...totals,
      onLeave: counts?.onLeave ?? 0,
    },
    members: supabasePulses,
    pulseSeries,
    pulseSeriesMode: pulseSeries.length ? "supabase" : "empty",
    mode: "supabase",
  });
}
