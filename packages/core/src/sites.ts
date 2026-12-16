/**
 * Website domains from browser window titles. The desktop app sees the focused window's title, not
 * its address, so it recognises the site from the title. Only the domain leaves the computer; the
 * title itself never does. Titles it cannot place are not recorded at all.
 */
const BROWSERS = /chrome|chromium|msedge|\bedge\b|firefox|brave|opera|vivaldi|safari|\barc\b|yandex|waterfox|librewolf|tor browser/i;

/** Window-title suffixes that browsers add, e.g. " - Google Chrome", " — Mozilla Firefox". */
const BROWSER_SUFFIX = /\s+[-–—]\s+(?:google chrome|chromium|microsoft\W*edge|mozilla firefox|firefox|brave|opera|vivaldi|safari|arc|yandex)\s*$/i;

// Site names as they appear in titles, matched on a whole title part (case-insensitive).
const KNOWN: [RegExp, string][] = [
  [/^youtube$/, "youtube.com"], [/^gmail$/, "mail.google.com"], [/^(inbox|sent mail|drafts) \(\d+\)$|@gmail\.com$/, "mail.google.com"],
  [/^google docs$/, "docs.google.com"], [/^google sheets$/, "sheets.google.com"], [/^google slides$/, "slides.google.com"], [/^google forms$/, "forms.google.com"],
  [/^google drive$|^my drive$/, "drive.google.com"], [/^google calendar$/, "calendar.google.com"], [/^google meet$|^meet$/, "meet.google.com"],
  [/^google maps$/, "maps.google.com"], [/^google search$/, "google.com"], [/^google translate$/, "translate.google.com"], [/^google$/, "google.com"],
  [/^github$/, "github.com"], [/^gitlab$/, "gitlab.com"], [/^stack overflow$/, "stackoverflow.com"], [/^chatgpt$/, "chatgpt.com"], [/^claude$/, "claude.ai"],
  [/^gemini$/, "gemini.google.com"], [/^perplexity$/, "perplexity.ai"], [/^linkedin$/, "linkedin.com"], [/^facebook$/, "facebook.com"], [/^instagram$/, "instagram.com"],
  [/^x$/, "x.com"], [/^twitter$/, "x.com"], [/^reddit$/, "reddit.com"], [/^whatsapp$/, "web.whatsapp.com"], [/^slack$/, "app.slack.com"],
  [/^notion$/, "notion.so"], [/^figma$/, "figma.com"], [/^trello$/, "trello.com"], [/^jira$/, "atlassian.net"], [/^confluence$/, "atlassian.net"],
  [/^asana$/, "app.asana.com"], [/^clickup$/, "app.clickup.com"], [/^monday\.com$/, "monday.com"], [/^canva$/, "canva.com"], [/^miro$/, "miro.com"],
  [/^airbnb$/, "airbnb.com"], [/^booking\.com$/, "booking.com"], [/^vrbo$/, "vrbo.com"], [/^vercel$/, "vercel.com"], [/^supabase$/, "supabase.com"],
  [/^outlook$|^mail - .+ - outlook$/, "outlook.office.com"], [/^microsoft teams$/, "teams.microsoft.com"], [/^zoom$/, "zoom.us"],
  [/^netflix$/, "netflix.com"], [/^amazon\.com$|^amazon$/, "amazon.com"], [/^wikipedia$/, "wikipedia.org"], [/^medium$/, "medium.com"],
  [/^upwork$/, "upwork.com"], [/^fiverr$/, "fiverr.com"], [/^shopify$/, "shopify.com"], [/^stripe$/, "stripe.com"], [/^paypal$/, "paypal.com"],
  [/^calendly$/, "calendly.com"], [/^loom$/, "loom.com"], [/^dropbox$/, "dropbox.com"], [/^hubspot$/, "hubspot.com"], [/^zendesk$/, "zendesk.com"],
  [/^intercom$/, "intercom.com"], [/^quickbooks$/, "quickbooks.intuit.com"], [/^xero$/, "xero.com"], [/^spotify$/, "open.spotify.com"],
  [/^tiktok$/, "tiktok.com"], [/^pinterest$/, "pinterest.com"], [/^discord$/, "discord.com"], [/^telegram( web)?$/, "web.telegram.org"],
  [/^dreampulse$/, "dreampulse.app"], [/^hostaway$/, "hostaway.com"], [/^guesty$/, "guesty.com"], [/^pricelabs$/, "pricelabs.co"],
];

// A host written in the title, e.g. "localhost:3000/me" or "example.com/pricing".
const HOST = /(?:^|[\s(])((?:localhost|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(?::\d{2,5})?)(?=[/\s)]|$)/i;

export function isBrowser(appName: string): boolean {
  return BROWSERS.test(appName);
}

/** The domain shown in a browser window, or null when the app is not a browser or the site is unknown. */
export function siteFromWindow(appName: string, title: string): string | null {
  if (!isBrowser(appName) || !title) return null;
  // Edge puts a zero-width space inside "Microsoft Edge".
  const clean = title.replace(/[​-‍﻿]/g, "").replace(BROWSER_SUFFIX, "").trim();
  if (!clean || /^new tab$|^start page$|^untitled$/i.test(clean)) return null;
  const parts = clean.split(/\s+[-–—|·•:]\s+|\s+\/\s+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  // The site name is usually the last part ("Pull requests · GitHub", "Inbox - Gmail").
  for (const part of [...parts].reverse()) for (const [re, domain] of KNOWN) if (re.test(part)) return domain;
  const host = clean.match(HOST)?.[1]?.toLowerCase();
  if (host && !/\.(png|jpe?g|gif|pdf|webp|svg|txt|csv|docx?|xlsx?)$/.test(host)) return host.replace(/^www\./, "");
  return null;
}
