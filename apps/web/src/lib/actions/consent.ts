"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";

/** The employee accepts, once per company, that their work activity is shared with it. */
export async function giveConsent(input: { company: string }) {
  return act(z.object({ company: z.string().uuid() }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("give_monitoring_consent", { p_company: v.company }));
    revalidatePath("/", "layout");
    return null;
  }, "Thanks, you are all set");
}
