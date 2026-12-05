import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdminSession } from "../../../_lib/admin-session";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
});

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("departments")
    .select("id, name, organization_id")
    .eq("organization_id", auth.organizationId)
    .order("name");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ departments: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data, error } = await auth.service
    .from("departments")
    .insert({ organization_id: auth.organizationId, name: parsed.data.name })
    .select("id, name")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ department: data });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data, error } = await auth.service
    .from("departments")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id)
    .eq("organization_id", auth.organizationId)
    .select("id, name")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ department: data });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const { error } = await auth.service
    .from("departments")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
