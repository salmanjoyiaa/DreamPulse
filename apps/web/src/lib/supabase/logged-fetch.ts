/**
 * Fetch for the server-side Supabase clients that reports failed database calls. A page that only reads
 * `data` would otherwise show a broken query as "nothing here". Logs the table or function, the code and
 * the message; never filter values, which can hold names or emails.
 */
export const loggedFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status >= 400) {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname.startsWith("/rest/v1/")) {
      const body = (await res.clone().json().catch(() => null)) as { code?: string; message?: string } | null;
      // P0001 is a rule refusing the request on purpose; the person sees that message.
      if (body?.code !== "P0001") console.error(`[db] ${init?.method ?? "GET"} ${url.pathname.slice(9)} ${res.status} ${body?.code ?? ""} ${body?.message ?? ""}`);
    }
  }
  return res;
};
