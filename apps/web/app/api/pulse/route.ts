import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { DREAMPULSE_ORG_ID } from "../../_lib/constants";
import { state } from "../../_lib/state";
import {
  demoPulseSeries,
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
    return NextResponse.json({
      accepted: true,
      receivedAt: new Date().toISOString(),
      type: body.type ?? "unknown",
      event: body.event,
      clientId: body.clientId,
      mode: "demo",
      reason: "missing_bearer_token",
    });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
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

  const orgId = body.orgId || DREAMPULSE_ORG_ID;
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
    if (error) {
      // already clocked in is fine — still push pulse
      attendance = { error: error.message };
    } else {
      attendance = { sessionId: data };
    }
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
      {
        accepted: false,
        error: pulseError.message,
        attendance,
      },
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
  const effectivePulses = supabasePulses ?? state.pulses;

  const supabaseSeries = await readPulseSeriesFromSupabase(PULSE_BUCKETS);
  const pulseSeries = supabaseSeries ?? demoPulseSeries(PULSE_BUCKETS);

  const totals = {
    working: effectivePulses.filter((p) => p.status === "working").length,
    onBreak: effectivePulses.filter((p) => p.status === "on_break").length,
    autoBreak: effectivePulses.filter((p) => p.status === "auto_break").length,
    offline: effectivePulses.filter((p) => p.status === "offline").length,
  };

  let onLeave = 0;
  if (supabasePulses) {
    const client = getSupabaseServerClient();
    const counts = client ? await readLiveStatusCounts(client) : null;
    onLeave = counts?.onLeave ?? 0;
  }

  return NextResponse.json({
    source: "hybrid_with_presence",
    updatedAt: new Date().toISOString(),
    summary: {
      ...totals,
      onLeave,
    },
    members: effectivePulses,
    pulseSeries,
    pulseSeriesMode: supabaseSeries ? "supabase" : "demo",
    mode: supabasePulses ? "supabase" : "demo",
  });
}
