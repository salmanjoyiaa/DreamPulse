import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";
import { resolveMembership } from "../../../_lib/org-context";

const allowed = new Set(["break", "pause", "resume", "clock_out", "clock_in"]);

export async function POST(request: NextRequest) {
  const route = await createSupabaseRouteClient();
  if (!route) {
    return NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 });
  }
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const membership = await resolveMembership(route, user.id);
  if (!membership) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json()) as {
    action?: string;
    project?: string | null;
  };
  if (!body.action || !allowed.has(body.action)) {
    return NextResponse.json({ error: "missing_action" }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const {
    data: { session },
  } = await route.auth.getSession();
  const token = session?.access_token;
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const orgId = membership.organization_id as string;
  let status = "working";
  let project = body.project ?? null;

  if (body.action === "clock_in") {
    const { error } = await userClient.rpc("dp_clock_in", {
      p_org_id: orgId,
      p_device_id: null,
    });
    if (error && !/already|open_session|duplicate/i.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    status = "working";
  } else if (body.action === "clock_out") {
    const { data, error } = await userClient.rpc("dp_transition_attendance", {
      p_org_id: orgId,
      p_action: "clock_out",
      p_project_id: null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    status = (data as { status?: string })?.status || "clocked_out";
  } else if (body.action === "resume") {
    const { data, error } = await userClient.rpc("dp_transition_attendance", {
      p_org_id: orgId,
      p_action: "resume",
      p_project_id: null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    status = (data as { status?: string })?.status || "working";
  } else {
    const { data, error } = await userClient.rpc("dp_transition_attendance", {
      p_org_id: orgId,
      p_action: "pause",
      p_project_id: null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    status = (data as { status?: string })?.status || "manual_break";
  }

  const mapped =
    status === "on_break" || status === "manual_break"
      ? "manual_break"
      : status === "offline" || status === "clocked_out"
        ? "clocked_out"
        : "working";

  return NextResponse.json({
    status: mapped,
    project,
    startedAt: new Date().toISOString(),
  });
}
