import "server-only";
import { ActionError, toActionError } from "@dreampulse/db";
import type { z } from "zod";

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; code: string; fieldErrors?: Record<string, string> };

export { ActionError };

/** Throws a friendly ActionError for a PostgREST error; returns data otherwise. */
export function unwrap<T>(res: { data: T; error: { message: string; code?: string; hint?: string } | null }): T {
  const err = toActionError(res.error);
  if (err) throw err;
  return res.data;
}

export function fail(message: string, code = "invalid"): never {
  throw new ActionError(message, code);
}

/**
 * Runs a server action body: validates input with zod, maps errors to a serialisable result,
 * and never leaks internal error text to the browser.
 */
export async function act<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  body: (data: z.output<S>) => Promise<T>,
  message?: string,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      fieldErrors[key] ??= issue.message;
    }
    return { ok: false, error: Object.values(fieldErrors)[0] ?? "Check the highlighted fields.", code: "validation", fieldErrors };
  }
  try {
    const data = await body(parsed.data);
    return { ok: true, data, message };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message, code: e.code };
    // Next.js uses thrown errors for redirect()/notFound(); let them through.
    if (e && typeof e === "object" && "digest" in e && typeof (e as { digest: unknown }).digest === "string" && (e as { digest: string }).digest.startsWith("NEXT_")) throw e;
    console.error("[action]", e);
    return { ok: false, error: "Something went wrong. Try again in a moment.", code: "unknown" };
  }
}
