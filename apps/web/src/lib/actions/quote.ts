"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { COUNTRIES } from "@dreampulse/config";
import { act, unwrap } from "../actions";
import { env } from "../env";
import { rateLimit } from "../rate-limit";
import { clientIp } from "../request";
import { adminClient } from "../supabase/admin";

// Domains of disposable inboxes: a quote needs a reachable address.
const DISPOSABLE = new Set(["mailinator.com", "10minutemail.com", "guerrillamail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com"]);

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .email("Enter a valid email address")
    .refine((e) => !DISPOSABLE.has(e.split("@")[1] ?? ""), "Use an address we can reply to"),
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Enter a valid number with its country code"),
  country: z.string().refine((c) => COUNTRIES.some((x) => x.code === c), "Choose a country"),
  company: z.string().trim().min(2, "Enter your company").max(160),
  job_title: z.string().trim().max(120).optional(),
  employees: z.coerce.number({ message: "Enter a number" }).int("Whole people only").min(1, "At least 1").max(100000, "Contact us directly for more than 100,000"),
  plan: z.enum(["basic", "pro", "enterprise"]).optional(),
  billing: z.enum(["monthly", "annual"]).optional(),
  start_by: z.enum(["asap", "1-month", "3-months", "exploring"]).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true, { message: "Please agree so we can contact you" }),
  website: z.string().max(500).optional(), // honeypot
});

export async function requestQuote(input: z.input<typeof schema>) {
  return act(schema, input, async (v) => {
    if (v.website) return null; // bots get a success and nothing else
    const ip = await clientIp();
    await rateLimit(`quote:${ip}`, 5, 3600);
    await rateLimit(`quote-email:${v.email}`, 3, 86400);
    const ipHash = createHash("sha256").update(`${ip}:${env().SUPABASE_SERVICE_ROLE_KEY.slice(-12)}`).digest("hex").slice(0, 32);
    unwrap(
      await adminClient().from("quote_requests").insert({
        full_name: v.full_name, email: v.email, phone: v.phone, country: v.country, company: v.company, job_title: v.job_title || null,
        employees: v.employees, plan: v.plan ?? null, billing: v.billing ?? null, start_by: v.start_by ?? null, message: v.message || null, ip_hash: ipHash,
      }),
    );
    return null;
  }, "Thanks. Your request is with our team and we’ll reply within one working day.");
}
