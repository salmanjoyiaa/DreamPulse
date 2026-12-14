"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { env } from "../env";
import { rateLimit } from "../rate-limit";
import { clientIp } from "../request";
import { adminClient } from "../supabase/admin";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a work email").max(200),
  company: z.string().trim().min(2, "Enter your company").max(120),
  team_size: z.enum(["1-10", "11-50", "51-200", "201-1000", "1000+"], { message: "Choose a team size" }),
  topic: z.enum(["demo", "pricing", "security"]).default("demo"),
  message: z.string().trim().max(2000).optional(),
  website: z.string().max(500).optional(), // honeypot: hidden from people, filled by bots
});

export async function requestDemo(input: z.input<typeof schema>) {
  return act(schema, input, async (v) => {
    if (v.website) return null; // pretend success so bots learn nothing
    const ip = await clientIp();
    await rateLimit(`demo:${ip}`, 5, 3600);
    const ipHash = createHash("sha256").update(`${ip}:${env().SUPABASE_SERVICE_ROLE_KEY.slice(-12)}`).digest("hex").slice(0, 32);
    const prefix = v.topic === "security" ? "[Security report] " : v.topic === "pricing" ? "[Pricing] " : "";
    unwrap(
      await adminClient().from("demo_requests").insert({
        full_name: v.full_name, email: v.email, company: v.company, team_size: v.team_size, message: v.message ? `${prefix}${v.message}` : prefix.trim() || null, ip_hash: ipHash,
      }),
    );
    return null;
  }, "Thanks. We will reply within one working day.");
}
