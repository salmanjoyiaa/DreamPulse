"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";

const settings = z.object({
  idle_warning_seconds: z.coerce.number().int().min(60).max(3600),
  auto_break_seconds: z.coerce.number().int().min(120).max(7200),
  auto_resume: z.boolean(),
  backdate_idle: z.boolean(),
  pause_on_lock: z.boolean(),
  screenshots_enabled: z.boolean(),
  capture_interval_minutes: z.coerce.number().int().refine((n) => [5, 10, 15].includes(n), "Choose 5, 10 or 15 minutes"),
  retention_days: z.coerce.number().int().min(1, "Keep captures for at least 1 day").max(30, "Keep captures for at most 30 days"),
  track_apps: z.boolean(),
  track_websites: z.boolean(),
  work_window_only: z.boolean(),
});
export type PolicySettings = z.infer<typeof settings>;

/** Saves the tracking settings. They apply to the desktop app straight away. */
export async function applyPolicy(input: { company: string; settings: PolicySettings }) {
  return act(
    z.object({ company: z.string().uuid(), settings }).superRefine((v, ctx) => {
      if (v.settings.auto_break_seconds <= v.settings.idle_warning_seconds)
        ctx.addIssue({ code: "custom", path: ["settings", "auto_break_seconds"], message: "The automatic break must start after the idle warning." });
    }),
    input,
    async (v) => {
      const sb = await getSupabase();
      unwrap(await sb.rpc("apply_policy", { p_company: v.company, p_settings: v.settings }));
      revalidatePath("/app/policies");
      revalidatePath("/app/captures");
      revalidatePath("/me", "layout");
      return null;
    },
    "Saved. The desktop app picks this up within a minute.",
  );
}
