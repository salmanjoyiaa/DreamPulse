import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { PASSWORD, USERS } from "./env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

test("security headers are set", async ({ request }) => {
  const h = (await request.get("/")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("cron endpoints refuse requests without the secret", async ({
  request,
}) => {
  for (const job of ["retention", "rollup", "health"]) {
    expect((await request.get(`/api/cron/${job}`)).status(), job).toBe(401);
    expect(
      (
        await request.get(`/api/cron/${job}`, {
          headers: { authorization: "Bearer wrong" },
        })
      ).status(),
      job,
    ).toBe(401);
  }
});

test("exports need a signed-in admin", async ({ request }) => {
  const res = await request.get("/api/export/timesheet", { maxRedirects: 0 });
  expect([307, 401, 403]).toContain(res.status());
});

test.describe("database isolation (row-level security)", () => {
  test.skip(!url || !anon, "Supabase URL and anon key not configured");

  async function signIn(email: string) {
    const c = createClient(url!, anon!, {
      db: { schema: "dreampulse" },
      auth: { persistSession: false },
    });
    const { data, error } = await c.auth.signInWithPassword({
      email,
      password: PASSWORD,
    });
    expect(error).toBeNull();
    return { c, uid: data.user!.id };
  }

  test("anonymous users read nothing", async () => {
    const c = createClient(url!, anon!, { db: { schema: "dreampulse" } });
    for (const t of [
      "companies",
      "profiles",
      "time_entries",
      "captures",
      "audit_log",
    ]) {
      const { data } = await c.from(t).select("id").limit(1);
      expect(data ?? [], t).toEqual([]);
    }
  });

  test("an employee sees only their own company and their own time", async () => {
    const { c, uid } = await signIn(USERS.employee);
    const { data: companies } = await c.from("companies").select("slug");
    expect(companies?.map((x) => x.slug)).toEqual(["dream-stays"]);
    const { data: others } = await c
      .from("time_entries")
      .select("id")
      .neq("user_id", uid)
      .limit(5);
    expect(others).toEqual([]);
    const { data: caps } = await c
      .from("captures")
      .select("id")
      .neq("user_id", uid)
      .limit(5);
    expect(caps).toEqual([]);
  });

  test("an employee cannot write to the audit log or approve their own leave", async () => {
    const { c, uid } = await signIn(USERS.employee);
    const { error } = await c
      .from("audit_log")
      .insert({ action: "fake", actor_id: uid } as never);
    expect(error).not.toBeNull();
    const { data } = await c
      .from("leave_requests")
      .update({ status: "approved" } as never)
      .eq("user_id", uid)
      .select("id");
    expect(data ?? []).toEqual([]);
  });

  test("an admin of one company cannot read another company", async () => {
    const { c } = await signIn(USERS.admin);
    const { data } = await c.from("companies").select("slug");
    expect(data?.map((x) => x.slug)).toEqual(["dream-stays"]);
  });
});
