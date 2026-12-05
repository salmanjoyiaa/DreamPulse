export type Gender = "male" | "female" | "prefer_not_to_say";
export type PlanTier = "basic" | "pro" | "enterprise";

export type OrgRole =
  | "superadmin"
  | "owner"
  | "admin"
  | "manager"
  | "hr"
  | "team_lead"
  | "employee"
  | "auditor";

export type AttendanceStatus =
  | "working"
  | "manual_break"
  | "auto_break"
  | "clocked_out"
  | "on_leave"
  | "offline";

export interface Profile {
  userId: string;
  email: string;
  fullName: string;
  gender: Gender | null;
  avatarPath: string | null;
  onboardingComplete: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  planTier: PlanTier;
  status: "active" | "suspended" | "onboarding";
}

export interface Membership {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
}
