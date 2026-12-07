import type { ReactNode } from "react";

type IconSpec = {
  match: RegExp;
  kind: "app" | "site";
  color: string;
  label: string;
  /** Simple path-ish glyph using CSS letter or host favicon */
  faviconHost?: string;
  glyph?: string;
};

const SPECS: IconSpec[] = [
  { match: /chrome|google chrome/i, kind: "app", color: "#4285F4", label: "Chrome", glyph: "C", faviconHost: "google.com" },
  { match: /slack/i, kind: "app", color: "#611F69", label: "Slack", glyph: "S", faviconHost: "slack.com" },
  { match: /cursor/i, kind: "app", color: "#F5F5F5", label: "Cursor", glyph: "Cu" },
  { match: /notion/i, kind: "app", color: "#FFFFFF", label: "Notion", glyph: "N", faviconHost: "notion.so" },
  { match: /zoom/i, kind: "app", color: "#2D8CFF", label: "Zoom", glyph: "Z", faviconHost: "zoom.us" },
  { match: /excel|spreadsheet/i, kind: "app", color: "#217346", label: "Excel", glyph: "X" },
  { match: /code|vscode|visual studio/i, kind: "app", color: "#007ACC", label: "VS Code", glyph: "VS" },
  { match: /figma/i, kind: "app", color: "#F24E1E", label: "Figma", glyph: "F", faviconHost: "figma.com" },
  { match: /github/i, kind: "site", color: "#FFFFFF", label: "GitHub", glyph: "GH", faviconHost: "github.com" },
  { match: /docs\.google|google docs/i, kind: "site", color: "#4285F4", label: "Docs", glyph: "D", faviconHost: "docs.google.com" },
  { match: /linear\.app|linear/i, kind: "site", color: "#5E6AD2", label: "Linear", glyph: "L", faviconHost: "linear.app" },
  { match: /vercel/i, kind: "site", color: "#FFFFFF", label: "Vercel", glyph: "▲", faviconHost: "vercel.com" },
  { match: /notion\.so/i, kind: "site", color: "#FFFFFF", label: "Notion", glyph: "N", faviconHost: "notion.so" },
];

function resolveSpec(label: string, kind?: string): IconSpec {
  const found = SPECS.find((s) => s.match.test(label));
  if (found) return found;
  const isSite = kind === "site" || /\./.test(label);
  const host = isSite ? label.replace(/^https?:\/\//, "").split("/")[0] : undefined;
  return {
    match: /.*/,
    kind: isSite ? "site" : "app",
    color: "var(--pulse)",
    label: label.slice(0, 2).toUpperCase(),
    glyph: label.slice(0, 2).toUpperCase(),
    faviconHost: host && host.includes(".") ? host : undefined,
  };
}

export function AppSiteIcon({
  label,
  kind,
  size = 20,
}: {
  label: string;
  kind?: "app" | "site" | string;
  size?: number;
}): ReactNode {
  const spec = resolveSpec(label, kind);
  const px = `${size}px`;

  if (spec.faviconHost) {
    return (
      <span
        className="inline-grid shrink-0 place-items-center overflow-hidden rounded-md border border-white/10 bg-black/30"
        style={{ width: px, height: px }}
        title={label}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(spec.faviconHost)}&sz=64`}
          alt=""
          width={size - 4}
          height={size - 4}
          className="opacity-90"
        />
      </span>
    );
  }

  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-md border border-white/10 text-[10px] font-semibold"
      style={{
        width: px,
        height: px,
        color: spec.color,
        background: `color-mix(in srgb, ${spec.color} 18%, transparent)`,
      }}
      title={label}
    >
      {spec.glyph}
    </span>
  );
}
