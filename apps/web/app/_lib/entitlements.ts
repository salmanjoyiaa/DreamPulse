import { NextResponse } from "next/server";

type PlanTier = "basic" | "pro" | "enterprise";
type FeatureKey = "projects" | "screenshots" | "basic_shifts" | "advanced_shifts";

const FEATURES: Record<PlanTier, FeatureKey[]> = {
  basic: ["basic_shifts"],
  pro: ["basic_shifts", "advanced_shifts", "projects", "screenshots"],
  enterprise: ["basic_shifts", "advanced_shifts", "projects", "screenshots"],
};

function hasFeature(plan: PlanTier, feature: FeatureKey) {
  return (FEATURES[plan] || FEATURES.basic).includes(feature);
}

export async function requireOrgFeature(
  service: { from: (table: string) => any },
  organizationId: string,
  feature: FeatureKey,
) {
  const { data } = await service
    .from("organizations")
    .select("plan_tier")
    .eq("id", organizationId)
    .maybeSingle();
  const plan = (data?.plan_tier || "basic") as PlanTier;
  if (!hasFeature(plan, feature)) {
    return {
      error: NextResponse.json(
        { error: "plan_feature_required", feature, plan },
        { status: 403 },
      ),
      plan,
    } as const;
  }
  return { plan } as const;
}
