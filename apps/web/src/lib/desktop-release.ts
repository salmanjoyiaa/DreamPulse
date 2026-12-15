import "server-only";
import { DESKTOP_RELEASES_URL } from "./public-env";

export type DesktopRelease = { version: string; publishedAt: string; windows?: string; macArm?: string; macIntel?: string; linux?: string };

/** "https://github.com/owner/repo/releases/latest" -> "owner/repo" */
const repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases/.exec(DESKTOP_RELEASES_URL)?.[1];

/**
 * Direct installer links from the newest published release, refreshed every ten minutes.
 * Null when nothing is published yet or GitHub cannot be reached, so the page can say so.
 */
export async function latestDesktopRelease(): Promise<DesktopRelease | null> {
  if (!repo) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "desktop-download-page" },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const r = (await res.json()) as { tag_name: string; published_at: string; assets: { name: string; browser_download_url: string }[] };
    const find = (re: RegExp) => r.assets.find((a) => re.test(a.name))?.browser_download_url;
    return {
      version: r.tag_name.replace(/^v/, ""),
      publishedAt: r.published_at,
      windows: find(/setup\.exe$/i) ?? find(/\.msi$/i),
      macArm: find(/(aarch64|arm64).*\.dmg$/i),
      macIntel: find(/(x64|x86_64|intel).*\.dmg$/i),
      linux: find(/\.AppImage$/) ?? find(/\.deb$/i),
    };
  } catch {
    return null;
  }
}
