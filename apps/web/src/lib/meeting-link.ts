/**
 * Turns what people paste into a full https link: a Google Meet code ("abc-defg-hij"), a link
 * without the scheme, or the whole invitation text. Returns null when there is no usable link.
 */
export function meetingLink(input: string): string | null {
  const text = input.trim();
  const code = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.exec(text);
  if (code) return `https://meet.google.com/${text.toLowerCase()}`;
  const found = /https:\/\/[^\s<>"']+/i.exec(text)?.[0] ?? (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(text) ? `https://${text}` : null);
  if (!found) return null;
  try {
    const url = new URL(found);
    if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

/** "Google Meet" for a known service, otherwise the host name. */
export function meetingService(link: string): string {
  let host = "";
  try {
    host = new URL(link).hostname;
  } catch {
    return "Link";
  }
  if (host === "meet.google.com") return "Google Meet";
  if (host === "zoom.us" || host.endsWith(".zoom.us")) return "Zoom";
  if (host === "teams.microsoft.com" || host === "teams.live.com") return "Microsoft Teams";
  return host.replace(/^www\./, "");
}
