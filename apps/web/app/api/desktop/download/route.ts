import { createReadStream, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_WIN =
  "https://github.com/salmanjoyiaa/DreamPulse-Desktop/releases/download/v1.0.1/DreamPulse-Setup-1.0.1.exe";

function installerUrl(platform: string) {
  if (platform === "win") {
    return (
      process.env.DESKTOP_WIN_INSTALLER_URL?.trim() ||
      process.env.NEXT_PUBLIC_DESKTOP_WIN_INSTALLER_URL?.trim() ||
      DEFAULT_WIN
    );
  }
  if (platform === "mac") {
    return process.env.DESKTOP_MAC_INSTALLER_URL?.trim() || null;
  }
  if (platform === "linux") {
    return process.env.DESKTOP_LINUX_INSTALLER_URL?.trim() || null;
  }
  return null;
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
      return NextResponse.json({ error: "bundle_missing" }, { status: 404 });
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

  if (normalized === "win" || normalized === "mac" || normalized === "linux") {
    const remote = installerUrl(normalized);
    const preferLocal = request.nextUrl.searchParams.get("local") === "1";

    if (normalized === "win" && preferLocal && existsSync(exePath)) {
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

    if (normalized === "win" && existsSync(exePath)) {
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

    return NextResponse.json(
      {
        error: normalized === "win" ? "installer_missing" : "coming_soon",
        message:
          normalized === "win"
            ? "Windows installer not configured. Set DESKTOP_WIN_INSTALLER_URL."
            : `${normalized} installer will be published via GitHub Actions releases.`,
      },
      { status: normalized === "win" ? 404 : 501 },
    );
  }

  return NextResponse.json(
    { error: "invalid_platform", allowed: ["win", "mac", "linux", "zip"] },
    { status: 400 },
  );
}
