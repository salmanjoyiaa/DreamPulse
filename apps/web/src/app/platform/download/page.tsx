import type { Metadata } from "next";
import { DesktopDownload } from "@/components/feature/desktop-download";
import { requirePlatform } from "@/lib/session";

export const metadata: Metadata = { title: "Desktop app" };

export default async function PlatformDownloadPage() {
  const { supabase } = await requirePlatform("/platform/download");
  return <DesktopDownload supabase={supabase} role="platform" />;
}
