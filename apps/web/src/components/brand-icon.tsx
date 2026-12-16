import {
  siAirbnb, siAndroidstudio, siAnthropic, siAsana, siBasecamp, siBookingdotcom, siBrave, siCalendly, siClaude, siClickup, siCursor, siDeepl,
  siDiscord, siDocker, siDropbox, siEvernote, siFacebook, siFigma, siFirefox, siGithub, siGitlab, siGmail, siGoogle, siGooglecalendar,
  siGooglechrome, siGoogledocs, siGoogledrive, siGooglemaps, siGooglemeet, siGooglesheets, siGoogletranslate, siGrammarly, siHubspot,
  siInstagram, siIntellijidea, siIntercom, siIterm2, siJira, siLinear, siLoom, siMessenger, siMiro, siNetflix, siNotion, siObsidian, siOpera,
  siPaypal, siPerplexity, siPinterest, siPostman, siProtonmail, siQuickbooks, siReddit, siSafari, siShopify, siSignal, siSpotify, siStripe,
  siSublimetext, siSupabase, siTelegram, siThunderbird, siTiktok, siTodoist, siTrello, siVercel, siVivaldi, siWhatsapp, siWordpress, siX,
  siXcode, siXero, siYoutube, siZendesk, siZoom,
} from "simple-icons";
import type { ReactNode } from "react";
import { Activity, AppWindow, Calculator, FileText, Folder, Image as ImageIcon, LayoutGrid, Lock, Scissors, Search, Settings, SquareTerminal, type LucideIcon } from "lucide-react";
import { cn } from "@dreampulse/ui";

type Glyph = { path: string; hex: string };
type Brand = { glyph?: Glyph; hex: string; mono?: string; icon?: LucideIcon; art?: ReactNode };

// Drawn marks for apps simple-icons does not carry (full colour, 24 x 24).
const SLACK = (
  <>
    <rect x="8.8" y="2" width="3.2" height="9.2" rx="1.6" fill="#36C5F0" />
    <rect x="2" y="8.8" width="5.2" height="3.2" rx="1.6" fill="#36C5F0" />
    <rect x="12.8" y="8.8" width="9.2" height="3.2" rx="1.6" fill="#2EB67D" />
    <rect x="12.8" y="2" width="3.2" height="5.2" rx="1.6" fill="#2EB67D" />
    <rect x="12" y="12.8" width="3.2" height="9.2" rx="1.6" fill="#ECB22E" />
    <rect x="16.8" y="12" width="5.2" height="3.2" rx="1.6" fill="#ECB22E" />
    <rect x="2" y="12" width="9.2" height="3.2" rx="1.6" fill="#E01E5A" />
    <rect x="8" y="16.8" width="3.2" height="5.2" rx="1.6" fill="#E01E5A" />
  </>
);
const VSCODE = (
  <>
    <path d="M17.4 2.3 22 4.5v15l-4.6 2.2-9.3-8.4-4.2 3.2L2 15.4V8.6l1.9-1.1 4.2 3.2z" fill="#0065A9" />
    <path d="M17.4 2.3 22 4.5v15l-4.6 2.2V2.3z" fill="#1F9CF0" />
    <path d="M17.4 7.4 11.6 12l5.8 4.6z" fill="#fff" fillOpacity=".92" />
    <path d="M3.9 7.5 8.1 10.7 5.4 12l2.7 1.3-4.2 3.2L2 15.4V8.6z" fill="#007ACC" />
  </>
);
const TEAMS = (
  <>
    <circle cx="17.5" cy="6.5" r="2.5" fill="#7B83EB" />
    <rect x="13" y="10" width="9" height="8" rx="2.5" fill="#7B83EB" />
    <rect x="2" y="5" width="13" height="14" rx="2.5" fill="#5059C9" />
    <path d="M5.5 9h6M8.5 9v6.5" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
  </>
);
const EDGE = (
  <>
    <circle cx="12" cy="12" r="10" fill="#0C59A4" />
    <path d="M12 2a10 10 0 0 1 9.8 8.1c.5 2.9-1.6 5-4.6 5-2.4 0-4.7-1.2-4.7-3.4 0-1.4 1.1-2.2 1.1-2.2S12.3 7 9 7c-3.5 0-6.6 2.8-7 6.4A10 10 0 0 1 12 2z" fill="#33C481" />
    <path d="M7.2 14.6c0 4 3.3 6.8 7.4 6.8A10 10 0 0 1 2 13.4c.4-3.6 3.5-6.4 7-6.4 1 0-1.8 2.4-1.8 7.6z" fill="#1B9DE2" />
  </>
);
const OFFICE = (letter: string, hex: string) => (
  <>
    <rect x="7" y="3" width="15" height="18" rx="2.5" fill={hex} fillOpacity=".55" />
    <rect x="2" y="6.5" width="12" height="11" rx="2" fill={hex} />
    <text x="8" y="15.2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff" fontFamily="Segoe UI, Arial, sans-serif">{letter}</text>
  </>
);
const A = (art: ReactNode, hex: string): Brand => ({ art, hex });
const I = (icon: LucideIcon, hex: string): Brand => ({ icon, hex });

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
  [/dreampulse/, I(Activity, "#FA6436")],
  [/\bedge\b|msedge/, A(EDGE, "#0C59A4")],
  [/slack/, A(SLACK, "#4A154B")], [/(microsoft )?teams/, A(TEAMS, "#5059C9")], [/zoom/, G(siZoom)], [/meet\.google|google meet/, G(siGooglemeet)],
  [/discord/, G(siDiscord)], [/whatsapp/, G(siWhatsapp)], [/telegram/, G(siTelegram)], [/signal/, G(siSignal)], [/messenger/, G(siMessenger)], [/skype/, M("#00AFF0", "S")],
  [/outlook|office365|live\.com|hotmail/, A(OFFICE("O", "#0F6CBD"), "#0F6CBD")], [/excel/, A(OFFICE("X", "#217346"), "#217346")], [/word\b|winword/, A(OFFICE("W", "#2B579A"), "#2B579A")],
  [/powerpoint/, A(OFFICE("P", "#C43E1C"), "#C43E1C")], [/onenote/, A(OFFICE("N", "#7719AA"), "#7719AA")],
  [/mail\.google|gmail/, G(siGmail)], [/docs\.google|google docs/, G(siGoogledocs)], [/sheets\.google|google sheets/, G(siGooglesheets)], [/drive\.google|google drive/, G(siGoogledrive)],
  [/maps\.google|google maps/, G(siGooglemaps)], [/calendar\.google|google calendar/, G(siGooglecalendar)], [/translate\.google/, G(siGoogletranslate)], [/google\./, G(siGoogle)],
  [/notion/, G(siNotion)], [/obsidian/, G(siObsidian)], [/evernote/, G(siEvernote)], [/todoist/, G(siTodoist)],
  [/figma/, G(siFigma)], [/miro/, G(siMiro)], [/canva/, M("#00C4CC", "C")], [/photoshop/, M("#31A8FF", "Ps")], [/illustrator/, M("#FF9A00", "Ai")], [/acrobat|adobe/, M("#EC1C24", "A")],
  [/github/, G(siGithub)], [/gitlab/, G(siGitlab)], [/jira|atlassian/, G(siJira)], [/trello/, G(siTrello)], [/asana/, G(siAsana)], [/linear/, G(siLinear)], [/clickup/, G(siClickup)], [/basecamp/, G(siBasecamp)], [/monday\.com/, M("#FF3D57", "m")],
  [/visual studio code|vscode|\bcode\b/, A(VSCODE, "#007ACC")], [/cursor/, G(siCursor)], [/intellij|webstorm|pycharm/, G(siIntellijidea)], [/xcode/, G(siXcode)], [/android studio/, G(siAndroidstudio)],
  [/sublime/, G(siSublimetext)], [/postman/, G(siPostman)], [/docker/, G(siDocker)], [/iterm/, G(siIterm2)], [/terminal|powershell|cmd\.exe/, I(SquareTerminal, "#9CA3AF")],
  [/snipping|screen ?sketch|snip/, I(Scissors, "#F472B6")], [/file explorer|^explorer|windows explorer/, I(Folder, "#FBBF24")],
  [/start menu|shell ?experience|start & search|searchhost|windows search/, I(LayoutGrid, "#4CC2FF")], [/^search$/, I(Search, "#4CC2FF")],
  [/system ?settings|^settings$/, I(Settings, "#9CA3AF")], [/notepad/, I(FileText, "#60A5FA")], [/calculator/, I(Calculator, "#9CA3AF")],
  [/^photos|microsoft photos|image viewer/, I(ImageIcon, "#34D399")], [/lock ?app|lock screen/, I(Lock, "#9CA3AF")],
  [/applicationframehost|windows apps/, I(AppWindow, "#9CA3AF")],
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
      style={{ width: size, height: size, background: b.art ? "rgba(255,255,255,.06)" : dark ? "rgba(255,255,255,.08)" : `${b.hex}26` }}
    >
      {b.art ? (
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} role="img">
          {b.art}
        </svg>
      ) : b.icon ? (
        <b.icon style={{ width: size * 0.54, height: size * 0.54, color: b.hex }} strokeWidth={2} />
      ) : b.glyph ? (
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

// Process names as Windows reports them, shown the way people know them.
const LABELS: [RegExp, string][] = [
  [/^snippingtool$|^screensketch$/i, "Snipping Tool"], [/shell ?experience ?host|^shellexperiencehost$/i, "Windows Start & search"],
  [/^startmenuexperiencehost$/i, "Windows Start menu"], [/^searchhost$|^searchapp$/i, "Windows Search"], [/^(windows )?explorer(\.exe)?$/i, "File Explorer"],
  [/^applicationframehost$/i, "Windows apps"], [/^msedge$/i, "Microsoft Edge"], [/^code$/i, "Visual Studio Code"], [/^chrome$/i, "Google Chrome"],
  [/^lockapp$/i, "Lock screen"], [/^taskmgr$/i, "Task Manager"], [/^systemsettings$/i, "Settings"], [/^windowsterminal$/i, "Windows Terminal"],
  [/^winword$/i, "Microsoft Word"], [/^excel$/i, "Microsoft Excel"], [/^powerpnt$/i, "Microsoft PowerPoint"], [/^ms-teams$|^teams$/i, "Microsoft Teams"],
];

/** A readable name for an app as the desktop app reports it. Domains are returned unchanged. */
export function appLabel(name: string): string {
  const n = name.trim();
  for (const [re, label] of LABELS) if (re.test(n)) return label;
  return n;
}
