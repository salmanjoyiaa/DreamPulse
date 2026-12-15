import type { Metadata } from "next";
import { DesktopDownload } from "@/components/feature/desktop-download";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Desktop app" };

export default async function DownloadPage() {
  const { supabase, company } = await requireArea("app", "/app/download");
  return <DesktopDownload supabase={supabase} companySlug={company.company_slug} role="admin" />;
}
