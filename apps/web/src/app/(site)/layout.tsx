import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";
import { publicSettings } from "@/lib/public-settings";

// Marketing pages are static; the contact email set in Platform → Settings refreshes within five minutes.
export const revalidate = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { contact_email } = await publicSettings();
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <SiteNav />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter email={contact_email} />
    </div>
  );
}
