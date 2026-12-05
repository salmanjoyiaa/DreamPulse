import { NextRequest, NextResponse } from "next/server";
import { state, updateApproval } from "../../_lib/state";

export async function GET() {
  return NextResponse.json({ items: state.approvals });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { id?: string; status?: "approved" | "rejected" };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }
  updateApproval(body.id, body.status);
  return NextResponse.json({ ok: true });
}
