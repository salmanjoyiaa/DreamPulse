import { NextResponse } from "next/server";
import { z } from "zod";
import { isPlatformAdmin } from "../../../_lib/org-context";
import {
  getSupabaseServiceRoleClient,
  serviceRoleConfigError,
} from "../../../_lib/supabase-server";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/),
  planTier: z.enum(["basic", "pro", "enterprise"]).default("basic"),
  adminEmail: z.string().email(),
  adminFullName: z.string().trim().min(2).max(120),
  adminPassword: z.string().min(8).max(128),
  adminGender: z.enum(["male", "female", "prefer_not_to_say"]).default("prefer_not_to_say"),
});

export async function GET() {
  const route = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!route || !service) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user || !(await isPlatformAdmin(route, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await service
    .from("organizations")
    .select("id, name, slug, plan_tier, status, employee_limit, created_at")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tenants: data ?? [] });
}

export async function POST(request: Request) {
  const route = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!route || !service) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user || !(await isPlatformAdmin(route, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const body = parsed.data;

  const { data: org, error: orgError } = await service
    .from("organizations")
    .insert({
      name: body.name,
      slug: body.slug,
      plan_tier: body.planTier,
      status: "onboarding",
    })
    .select("id, name, slug, plan_tier, status")
    .single();

  if (orgError || !org) {
    return NextResponse.json({ error: orgError?.message || "org_create_failed" }, { status: 500 });
  }

  const { data: authUser, error: authError } = await service.auth.admin.createUser({
    email: body.adminEmail,
    password: body.adminPassword,
    email_confirm: true,
    user_metadata: { full_name: body.adminFullName },
  });

  if (authError || !authUser.user) {
    await service.from("organizations").delete().eq("id", org.id);
    return NextResponse.json({ error: authError?.message || "admin_create_failed" }, { status: 500 });
  }

  await service.from("profiles").upsert({
    id: authUser.user.id,
    full_name: body.adminFullName,
    email: body.adminEmail,
    gender: body.adminGender,
    onboarding_complete: false,
  });

  const { error: memError } = await service.from("organization_memberships").insert({
    organization_id: org.id,
    user_id: authUser.user.id,
    role: "owner",
    title: "Organization Admin",
    is_active: true,
  });

  if (memError) {
    return NextResponse.json({ error: memError.message }, { status: 500 });
  }

  await service.from("audit_events").insert({
    organization_id: org.id,
    actor_user_id: user.id,
    action: "platform.create_tenant",
    meta: { slug: body.slug, plan: body.planTier, adminEmail: body.adminEmail },
  });

  await service.from("leave_types").insert([
    { organization_id: org.id, name: "Annual leave", paid: true },
    { organization_id: org.id, name: "Sick leave", paid: true },
    { organization_id: org.id, name: "Unpaid leave", paid: false },
  ]);

  return NextResponse.json({
    ok: true,
    organization: org,
    admin: { email: body.adminEmail, userId: authUser.user.id },
  });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "suspended", "onboarding", "churned"]).optional(),
  planTier: z.enum(["basic", "pro", "enterprise"]).optional(),
  employeeLimit: z.number().int().positive().optional(),
});

export async function PATCH(request: Request) {
  const route = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!route || !service) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }
  const {
    data: { user },
  } = await route.auth.getUser();
  if (!user || !(await isPlatformAdmin(route, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.planTier) updates.plan_tier = parsed.data.planTier;
  if (parsed.data.employeeLimit) updates.employee_limit = parsed.data.employeeLimit;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "no_updates" }, { status: 400 });
  }

  const { data, error } = await service
    .from("organizations")
    .update(updates)
    .eq("id", parsed.data.id)
    .select("id, name, slug, plan_tier, status, employee_limit")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await service.from("audit_events").insert({
    organization_id: parsed.data.id,
    actor_user_id: user.id,
    action: "platform.update_tenant",
    metadata: updates,
  });

  return NextResponse.json({ ok: true, tenant: data });
}
