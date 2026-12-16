import "server-only";
import { PLAN_FEATURES } from "@dreampulse/config";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { DreamPulseClient, MembershipContext, SessionContext } from "@dreampulse/db";
import { createClient } from "./supabase/server";
import { env } from "./env";

export const COMPANY_COOKIE = "dp_company";

export type Session = SessionContext & {
  user_id: string;
  email: string;
  full_name: string;
  aal: "aal1" | "aal2";
  hasMfa: boolean;
};

/** The signed-in user's context, once per request. Null when signed out. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data, error }, aal] = await Promise.all([supabase.rpc("my_context"), supabase.auth.mfa.getAuthenticatorAssuranceLevel()]);
  if (error || !data) return null;
  const ctx = data as unknown as SessionContext;
  return {
    ...ctx,
    user_id: user.id,
    email: user.email ?? "",
    full_name: ctx.profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? user.email ?? "",
    aal: (aal.data?.currentLevel ?? "aal1") as "aal1" | "aal2",
    hasMfa: aal.data?.nextLevel === "aal2",
  };
});

export const getSupabase = cache(createClient);

export type Area = "me" | "app" | "platform";

export type AreaContext = {
  session: Session;
  supabase: DreamPulseClient;
  company: MembershipContext;
  companies: MembershipContext[];
};

async function pickCompany(options: MembershipContext[]): Promise<MembershipContext | null> {
  if (!options.length) return null;
  const preferred = (await cookies()).get(COMPANY_COOKIE)?.value;
  return options.find((m) => m.company_id === preferred) ?? options[0]!;
}

/** Suspended and archived companies cannot be opened; the database also refuses their time writes. */
export const isOpen = (m: MembershipContext) => m.company_status === "active" || m.company_status === "onboarding";

/** Where a user lands after sign-in. */
export function homeFor(session: Session): string {
  if (session.is_super_admin) return "/platform";
  const open = session.memberships.filter(isOpen);
  if (open.some((m) => m.role === "admin")) return "/app";
  if (open.length) return "/me";
  return session.memberships.length ? "/no-access?reason=suspended" : "/no-access";
}

function needsMfa(session: Session, area: Area, company: MembershipContext | null): boolean {
  if (session.aal === "aal2") return false;
  if (area === "platform") return env().APP_ENV === "production";
  if (area === "app") return !!company?.require_mfa;
  return false;
}

/** Guards a company-scoped area. Redirects instead of rendering anything it should not. */
export async function requireArea(area: "me" | "app", path = `/${area}`): Promise<AreaContext> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (session.profile?.must_change_password) redirect(`/account/password?next=${encodeURIComponent(path)}`);
  if (session.profile && !session.profile.onboarded_at) redirect(`/welcome?next=${encodeURIComponent(path)}`);
  // Each person has one place per company: admins manage it under /app, employees work under /me.
  const companies = session.memberships.filter((m) => (m.role === "admin") === (area === "app")).filter(isOpen);
  const company = await pickCompany(companies);
  if (!company) {
    const home = homeFor(session);
    redirect(home === `/${area}` ? "/no-access" : home);
  }
  if (needsMfa(session, area, company)) redirect(`/account/mfa?next=${encodeURIComponent(path)}`);
  // Employees accept the tracking notice once before using their workspace. (undefined: the
  // database predates consent, so there is nothing to record it in yet.)
  if (area === "me" && company.monitoring_consent_at === null) redirect(`/welcome/consent?next=${encodeURIComponent(path)}`);
  const feature = featureFor(path.split("?")[0]!);
  if (feature && !(await companyFeatures(company.company_id)).has(feature)) redirect(`/${area}/locked?feature=${feature}`);
  return { session, supabase: await getSupabase(), company, companies };
}

/** Features the company can use: its plan plus super-admin overrides. */
export const companyFeatures = cache(async (companyId: string): Promise<Set<string>> => {
  const { data, error } = await (await getSupabase()).rpc("company_features", { p_company: companyId });
  // Feature switches are product packaging, not access control (RLS is): never lock people out on a read error.
  if (error || !data) return new Set(Object.keys(PLAN_FEATURES));
  return new Set(data);
});

/** Route prefixes that need a feature. */
export const FEATURE_ROUTES: [string, string][] = [
  ["/app/leave", "leave"],
  ["/app/shifts", "shifts"],
  ["/app/projects", "projects"],
  ["/app/activity", "activity"],
  ["/app/captures", "screenshots"],
  ["/app/reports", "basic_reports"],
  ["/app/payroll", "payroll"],
  ["/me/payslips", "payroll"],
  ["/me/leave", "leave"],
  ["/me/projects", "projects"],
  ["/me/captures", "screenshots"],
];

export const featureFor = (path: string) => FEATURE_ROUTES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1];

export async function requirePlatform(path = "/platform"): Promise<{ session: Session; supabase: DreamPulseClient }> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!session.is_super_admin) redirect(homeFor(session));
  if (session.profile?.must_change_password) redirect(`/account/password?next=${encodeURIComponent(path)}`);
  if (session.profile && !session.profile.onboarded_at) redirect(`/welcome?next=${encodeURIComponent(path)}`);
  if (needsMfa(session, "platform", null)) redirect(`/account/mfa?next=${encodeURIComponent(path)}`);
  return { session, supabase: await getSupabase() };
}

export async function requireUser(path = "/"): Promise<{ session: Session; supabase: DreamPulseClient }> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  return { session, supabase: await getSupabase() };
}
