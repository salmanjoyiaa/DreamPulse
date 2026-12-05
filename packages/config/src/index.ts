export const brand = {
  bg: "#0C0B09",
  bgSecondary: "#151310",
  surface: "#211E1A",
  border: "#302B26",
  copper: "#513021",
  orange: "#FF6934",
  amber: "#FFAD52",
  warmWhite: "#F5F1EB",
  muted: "#A39B91",
  success: "#34D399",
} as const;

export const plans = ["basic", "pro", "enterprise"] as const;
export type PlanTier = (typeof plans)[number];

export const genders = ["male", "female", "prefer_not_to_say"] as const;
export type Gender = (typeof genders)[number];

export const GENDER_LABELS: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  prefer_not_to_say: "Prefer not to say",
};
