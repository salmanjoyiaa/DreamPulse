import { createReadStream, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";

/**
 * Production installer is hosted on GitHub Releases (exe ~96MB — too large for Vercel).
 * Local/dev can serve from public/desktop when present.
 */
const DEFAULT_WIN_INSTALLER_URL =
  "https://github.com/salmanjoyiaa/DreamPulse-Desktop/releases/download/v1.0.1/DreamPulse-Setup-1.0.1.exe";

function windowsInstallerUrl() {
  return (
    process.env.DESKTOP_WIN_INSTALLER_URL?.trim() ||
    process.env.NEXT_PUBLIC_DESKTOP_WIN_INSTALLER_URL?.trim() ||
    DEFAULT_WIN_INSTALLER_URL
  );
}

export async function GET(request: NextRequest) {
  const platform = request.nextUrl.searchParams.get("platform") ?? "win";
  const normalized =
    platform === "windows" ? "win" : platform === "macos" ? "mac" : platform;

  const desktopDir = join(process.cwd(), "public", "desktop");
  const exePath = join(desktopDir, "DreamPulse-Setup.exe");
  const zipPath = join(desktopDir, "DreamPulse-Tracker.zip");

  if (normalized === "zip" || request.nextUrl.searchParams.get("bundle") === "1") {
    if (!existsSync(zipPath)) {
      return NextResponse.json(
        {
          error: "bundle_missing",
          message: "Developer source zip not found.",
        },
        { status: 404 },
      );
    }
    const stat = statSync(zipPath);
    const stream = createReadStream(zipPath);
    return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(stat.size),
        "Content-Disposition": 'attachment; filename="DreamPulse-Tracker.zip"',
      },
    });
  }

  if (normalized === "win") {
    // Prefer remote installer on Vercel / when env is set; local file for offline E2E.
    const remote = windowsInstallerUrl();
    const preferLocal = request.nextUrl.searchParams.get("local") === "1";
    if (!preferLocal && remote) {
      return NextResponse.redirect(remote, 302);
    }
    if (existsSync(exePath)) {
      const stat = statSync(exePath);
      const stream = createReadStream(exePath);
      return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(stat.size),
          "Content-Disposition": 'attachment; filename="DreamPulse-Setup.exe"',
        },
      });
    }
    if (remote) {
      return NextResponse.redirect(remote, 302);
    }
    return NextResponse.json(
      {
        error: "installer_missing",
        message:
          "DreamPulse-Setup.exe not found. Set DESKTOP_WIN_INSTALLER_URL or build with npm run dist:win.",
      },
      { status: 404 },
    );
  }

  if (normalized === "mac" || normalized === "linux") {
    return NextResponse.json(
      {
        error: "coming_soon",
        message: `${normalized === "mac" ? "macOS" : "Linux"} installer is coming soon. Use Windows DreamPulse-Setup.exe for now.`,
      },
      { status: 501 },
    );
  }

  return NextResponse.json(
    { error: "invalid_platform", allowed: ["win", "mac", "linux", "zip"] },
    { status: 400 },
  );
}
