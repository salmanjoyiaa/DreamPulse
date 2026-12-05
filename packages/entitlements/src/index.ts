import type { PlanTier } from "@dreampulse/config";

export type FeatureKey =
  | "attendance"
  | "breaks"
  | "basic_shifts"
  | "basic_reports"
  | "projects"
  | "screenshots"
  | "activity_summaries"
  | "advanced_shifts"
  | "approvals"
  | "advanced_reports"
  | "advanced_permissions"
  | "advanced_audit"
  | "integrations";

const BASIC: FeatureKey[] = [
  "attendance",
  "breaks",
  "basic_shifts",
  "basic_reports",
];

const PRO: FeatureKey[] = [
  ...BASIC,
  "projects",
  "screenshots",
  "activity_summaries",
  "advanced_shifts",
  "approvals",
  "advanced_reports",
];

const ENTERPRISE: FeatureKey[] = [
  ...PRO,
  "advanced_permissions",
  "advanced_audit",
  "integrations",
];

const BY_PLAN: Record<PlanTier, FeatureKey[]> = {
  basic: BASIC,
  pro: PRO,
  enterprise: ENTERPRISE,
};

export function featuresForPlan(plan: PlanTier): Set<FeatureKey> {
  return new Set(BY_PLAN[plan] ?? BASIC);
}

export function hasFeature(plan: PlanTier, feature: FeatureKey): boolean {
  return featuresForPlan(plan).has(feature);
}

export function assertFeature(plan: PlanTier, feature: FeatureKey): void {
  if (!hasFeature(plan, feature)) {
    throw new Error(`Plan '${plan}' does not include feature '${feature}'`);
  }
}
