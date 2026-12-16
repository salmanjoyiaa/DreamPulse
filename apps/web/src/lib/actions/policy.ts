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
  retention_days: z.coerce.number().int().min(1).max(7),
  blur_by_default: z.boolean(),
  skip_private_windows: z.boolean(),
  track_apps: z.boolean(),
  track_websites: z.boolean(),
  work_window_only: z.boolean(),
  require_acknowledgement: z.boolean(),
  notify_on_admin_view: z.boolean(),
});
export type PolicySettings = z.infer<typeof settings>;

const done = () => {
  revalidatePath("/app/policies");
  revalidatePath("/me/collected");
};

export async function savePolicyDraft(input: { company: string; settings: PolicySettings }) {
  return act(
    z.object({ company: z.string().uuid(), settings }).superRefine((v, ctx) => {
      if (v.settings.auto_break_seconds <= v.settings.idle_warning_seconds)
        ctx.addIssue({ code: "custom", path: ["settings", "auto_break_seconds"], message: "Auto-break must come after the idle warning." });
      if (v.settings.screenshots_enabled && !v.settings.skip_private_windows)
        ctx.addIssue({ code: "custom", path: ["settings", "skip_private_windows"], message: "Private windows are always skipped when captures are on." });
    }),
    input,
    async (v) => {
      const sb = await getSupabase();
      const row = unwrap(await sb.rpc("save_policy_draft", { p_company: v.company, p_settings: v.settings }));
      done();
      return { id: (row as { id: string }).id };
    },
    "Draft saved",
  );
}

export async function submitPolicy(input: { id: string }) {
  return act(z.object({ id: z.string().uuid() }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("submit_policy", { p_policy: v.id }));
    done();
    return null;
  }, "Sent to DreamPulse for approval");
}

export async function withdrawPolicy(input: { id: string }) {
  return act(z.object({ id: z.string().uuid() }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("withdraw_policy", { p_policy: v.id }));
    done();
    return null;
  }, "Withdrawn. It is a draft again.");
}
