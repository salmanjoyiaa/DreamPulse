import { z } from "zod";
import { genders, plans } from "@dreampulse/config";

export const genderSchema = z.enum(genders);
export const planTierSchema = z.enum(plans);

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128).optional(),
  gender: genderSchema,
  avatarPath: z.string().min(1).nullable().optional(),
});

export const createEmployeeSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2).max(120),
  gender: genderSchema.optional(),
  password: z.string().min(8).max(128).optional(),
  useInvite: z.boolean().default(false),
  departmentId: z.string().uuid().optional(),
  role: z.enum(["employee", "manager", "hr", "team_lead", "admin"]).default("employee"),
});

export const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/),
  planTier: planTierSchema.default("basic"),
  adminEmail: z.string().email(),
  adminFullName: z.string().trim().min(2).max(120),
  adminPassword: z.string().min(8).max(128),
  adminGender: genderSchema.default("prefer_not_to_say"),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
