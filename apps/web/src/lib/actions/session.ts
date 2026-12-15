"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act } from "../actions";
import { COMPANY_COOKIE, getSession } from "../session";
import { createClient } from "../supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Only this browser: the desktop app keeps its own session, so people sign in there once.
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(COMPANY_COOKIE);
  redirect("/login?signed_out=1");
}

export async function switchCompany(companyId: string, area: "me" | "app") {
  return act(z.string().uuid(), companyId, async (id) => {
    const session = await getSession();
    if (!session?.memberships.some((m) => m.company_id === id)) throw new Error("not a member");
    (await cookies()).set(COMPANY_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    redirect(`/${area}`);
  });
}
