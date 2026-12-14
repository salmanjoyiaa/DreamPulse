/**
 * Only same-origin, absolute-path redirects. Blocks //evil.com, /\evil.com, scheme tricks, and
 * control characters (URL parsers strip tabs and newlines, so "/\t/evil.com" would become "//evil.com").
 * The final check resolves the path the way the browser and the server will, and compares origins.
 */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next || typeof next !== "string" || next.length > 2000) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  try {
    const base = "http://dreampulse.invalid";
    const u = new URL(next, base);
    if (u.origin !== base) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
