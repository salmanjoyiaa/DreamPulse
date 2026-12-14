import { z } from "zod";

/**
 * Environment contract. Validated at boot by the web app (instrumentation.ts),
 * the scripts and the installer. Fails fast with a readable list of problems.
 */
const appEnv = z.enum(["development", "test", "staging", "production"]).default("development");

const url = z.url({ message: "must be a full URL, e.g. https://xyz.supabase.co" });

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, "must be the project's anon (publishable) key"),
  NEXT_PUBLIC_SITE_URL: url.default("http://localhost:3000"),
  NEXT_PUBLIC_DESKTOP_RELEASES_URL: url.default("https://github.com/salmanjoyiaa/DreamPulse/releases/latest"),
});

export const serverEnvSchema = publicEnvSchema.extend({
  APP_ENV: appEnv,
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, "must be the project's service role key (server only)"),
  CRON_SECRET: z.string().min(16, "must be at least 16 characters").optional(),
  SEED_PASSWORD: z.string().min(10).optional(),
  ALLOW_SEED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvError extends Error {
  constructor(public readonly issues: string[]) {
    super(
      `DreamPulse cannot start: the environment is not valid.\n` +
        issues.map((i) => `  • ${i}`).join("\n") +
        `\nSee .env.example for every variable and what it does.`,
    );
    this.name = "EnvError";
  }
}

function format(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join(".") || "(root)"} ${issue.message}`);
}

export function parseServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) throw new EnvError(format(result.error));
  return result.data;
}

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) throw new EnvError(format(result.error));
  return result.data;
}

/** Seeding is refused in production unless ALLOW_SEED=true. */
export function seedingAllowed(env: Pick<ServerEnv, "APP_ENV" | "ALLOW_SEED">): boolean {
  return env.APP_ENV !== "production" || env.ALLOW_SEED;
}
