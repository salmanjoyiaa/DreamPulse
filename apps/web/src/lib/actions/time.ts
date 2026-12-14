"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";

const company = z.string().uuid();
const project = z.string().uuid().nullable().optional();

function done() {
  revalidatePath("/me", "layout");
}

export async function clockIn(input: { company: string; project?: string | null }) {
  return act(z.object({ company, project }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("clock_in", { p_company: v.company, p_project: v.project ?? undefined, p_source: "web" }));
    done();
    return null;
  }, "Clocked in");
}

export async function startBreak(input: { company: string }) {
  return act(z.object({ company }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("start_break", { p_company: v.company, p_source: "web" }));
    done();
    return null;
  }, "Break started");
}

export async function pauseTracking(input: { company: string }) {
  return act(z.object({ company }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("pause_tracking", { p_company: v.company, p_source: "web" }));
    done();
    return null;
  }, "Paused. Time is not counted until you resume.");
}

export async function resumeWork(input: { company: string; project?: string | null }) {
  return act(z.object({ company, project }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("resume_work", { p_company: v.company, p_project: v.project ?? undefined, p_source: "web" }));
    done();
    return null;
  });
}

export async function clockOut(input: { company: string }) {
  return act(z.object({ company }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("clock_out", { p_company: v.company, p_source: "web" }));
    done();
    return null;
  }, "Clocked out. See you next time.");
}
