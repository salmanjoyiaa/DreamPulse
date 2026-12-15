import {
  siAirbnb, siAndroidstudio, siAnthropic, siAsana, siBasecamp, siBookingdotcom, siBrave, siCalendly, siClaude, siClickup, siCursor, siDeepl,
  siDiscord, siDocker, siDropbox, siEvernote, siFacebook, siFigma, siFirefox, siGithub, siGitlab, siGmail, siGoogle, siGooglecalendar,
  siGooglechrome, siGoogledocs, siGoogledrive, siGooglemaps, siGooglemeet, siGooglesheets, siGoogletranslate, siGrammarly, siHubspot,
  siInstagram, siIntellijidea, siIntercom, siIterm2, siJira, siLinear, siLoom, siMessenger, siMiro, siNetflix, siNotion, siObsidian, siOpera,
  siPaypal, siPerplexity, siPinterest, siPostman, siProtonmail, siQuickbooks, siReddit, siSafari, siShopify, siSignal, siSpotify, siStripe,
  siSublimetext, siSupabase, siTelegram, siThunderbird, siTiktok, siTodoist, siTrello, siVercel, siVivaldi, siWhatsapp, siWordpress, siX,
  siXcode, siXero, siYoutube, siZendesk, siZoom,
} from "simple-icons";
import { cn } from "@dreampulse/ui";

type Glyph = { path: string; hex: string };
type Brand = { glyph?: Glyph; hex: string; mono?: string };

/**
 * Logos for apps and website domains, bundled with the app (simple-icons, CC0). Nothing is fetched from
 * third parties: a favicon service would learn which sites a company's employees visit. Brands that
 * simple-icons does not carry get a coloured monogram in the brand colour instead.
 */
const G = (s: Glyph): Brand => ({ glyph: s, hex: `#${s.hex}` });
const M = (hex: string, mono: string): Brand => ({ hex, mono });

// Matched against lowercase app names (substring) and domains (suffix).
const RULES: [RegExp, Brand][] = [
  [/chrome/, G(siGooglechrome)], [/firefox/, G(siFirefox)], [/safari/, G(siSafari)], [/brave/, G(siBrave)], [/opera/, G(siOpera)], [/vivaldi/, G(siVivaldi)],
  [/\bedge\b|msedge/, M("#0078D7", "E")],
  [/slack/, M("#4A154B", "S")], [/(microsoft )?teams/, M("#5059C9", "T")], [/zoom/, G(siZoom)], [/meet\.google|google meet/, G(siGooglemeet)],
  [/discord/, G(siDiscord)], [/whatsapp/, G(siWhatsapp)], [/telegram/, G(siTelegram)], [/signal/, G(siSignal)], [/messenger/, G(siMessenger)], [/skype/, M("#00AFF0", "S")],
  [/outlook|office365|live\.com|hotmail/, M("#0F6CBD", "O")], [/excel/, M("#217346", "X")], [/word\b|winword/, M("#2B579A", "W")], [/powerpoint/, M("#B7472A", "P")], [/onenote/, M("#7719AA", "N")],
  [/mail\.google|gmail/, G(siGmail)], [/docs\.google|google docs/, G(siGoogledocs)], [/sheets\.google|google sheets/, G(siGooglesheets)], [/drive\.google|google drive/, G(siGoogledrive)],
  [/maps\.google|google maps/, G(siGooglemaps)], [/calendar\.google|google calendar/, G(siGooglecalendar)], [/translate\.google/, G(siGoogletranslate)], [/google\./, G(siGoogle)],
  [/notion/, G(siNotion)], [/obsidian/, G(siObsidian)], [/evernote/, G(siEvernote)], [/todoist/, G(siTodoist)],
  [/figma/, G(siFigma)], [/miro/, G(siMiro)], [/canva/, M("#00C4CC", "C")], [/photoshop/, M("#31A8FF", "Ps")], [/illustrator/, M("#FF9A00", "Ai")], [/acrobat|adobe/, M("#EC1C24", "A")],
  [/github/, G(siGithub)], [/gitlab/, G(siGitlab)], [/jira|atlassian/, G(siJira)], [/trello/, G(siTrello)], [/asana/, G(siAsana)], [/linear/, G(siLinear)], [/clickup/, G(siClickup)], [/basecamp/, G(siBasecamp)], [/monday\.com/, M("#FF3D57", "m")],
  [/visual studio code|vscode|\bcode\b/, M("#007ACC", "VS")], [/cursor/, G(siCursor)], [/intellij|webstorm|pycharm/, G(siIntellijidea)], [/xcode/, G(siXcode)], [/android studio/, G(siAndroidstudio)],
  [/sublime/, G(siSublimetext)], [/postman/, G(siPostman)], [/docker/, G(siDocker)], [/iterm/, G(siIterm2)], [/terminal|powershell|cmd\.exe/, M("#2D2D2D", ">_")],
  [/vercel/, G(siVercel)], [/supabase/, G(siSupabase)],
  [/claude|anthropic/, G(siClaude)], [/anthropic\.com/, G(siAnthropic)], [/chatgpt|openai/, M("#10A37F", "AI")], [/perplexity/, G(siPerplexity)], [/grammarly/, G(siGrammarly)], [/deepl/, G(siDeepl)],
  [/dropbox/, G(siDropbox)], [/zendesk/, G(siZendesk)], [/intercom/, G(siIntercom)], [/hubspot/, G(siHubspot)], [/salesforce/, M("#00A1E0", "SF")],
  [/shopify/, G(siShopify)], [/stripe/, G(siStripe)], [/paypal/, G(siPaypal)], [/quickbooks|intuit/, G(siQuickbooks)], [/xero/, G(siXero)], [/wordpress/, G(siWordpress)],
  [/booking\.com|booking/, G(siBookingdotcom)], [/airbnb/, G(siAirbnb)], [/calendly/, G(siCalendly)], [/loom/, G(siLoom)], [/proton/, G(siProtonmail)], [/thunderbird/, G(siThunderbird)],
  [/spotify/, G(siSpotify)], [/youtube/, G(siYoutube)], [/netflix/, G(siNetflix)], [/facebook/, G(siFacebook)], [/instagram/, G(siInstagram)], [/tiktok/, G(siTiktok)],
  [/pinterest/, G(siPinterest)], [/reddit/, G(siReddit)], [/linkedin/, M("#0A66C2", "in")], [/(^|\.)x\.com|twitter/, G(siX)],
];

const PALETTE = ["#FA6436", "#FAAC36", "#A78BFA", "#34D399", "#60A5FA", "#F472B6", "#22D3EE", "#F59E0B"];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function brandFor(name: string): Brand {
  const n = name.toLowerCase().trim();
  for (const [re, b] of RULES) if (re.test(n)) return b;
  const base = n.replace(/^(www|app|inbox|extranet|portal|my)\./, "");
  const letter = (base.match(/[a-z0-9]/)?.[0] ?? "?").toUpperCase();
  return M(PALETTE[hash(base) % PALETTE.length]!, letter);
}

/** Readable foreground for a brand colour: very dark brands (GitHub, Notion, X) render white on a tint. */
function isDark(hex: string) {
  const v = parseInt(hex.slice(1), 16);
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 70;
}

export function BrandIcon({ name, size = 28, className }: { name: string; size?: number; className?: string }) {
  const b = brandFor(name);
  const dark = isDark(b.hex);
  const fg = dark ? "#f4efe9" : b.hex;
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-[28%] ring-1 ring-white/[.08] ring-inset", className)}
      style={{ width: size, height: size, background: dark ? "rgba(255,255,255,.08)" : `${b.hex}26` }}
    >
      {b.glyph ? (
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} fill={fg} role="img">
          <path d={b.glyph.path} />
        </svg>
      ) : (
        <span className="font-semibold leading-none" style={{ color: fg, fontSize: Math.max(9, size * (b.mono && b.mono.length > 1 ? 0.34 : 0.44)) }}>
          {b.mono}
        </span>
      )}
    </span>
  );
}
