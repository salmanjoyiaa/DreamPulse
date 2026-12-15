import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { NavProgress } from "@/components/brand/nav-progress";
import { Splash } from "@/components/brand/splash";
import { Providers } from "@/components/providers";
import "./globals.css";

// Geist for interface text and numbers; Schibsted Grotesk (an editorial grotesque) for headings.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted", display: "swap", weight: ["500", "600", "700", "800"] });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "DreamPulse · Workforce time you can trust", template: "%s · DreamPulse" },
  description:
    "Transparent time tracking for distributed teams: attendance, projects and policy-controlled captures that employees can see too.",
  applicationName: "DreamPulse",
  openGraph: { type: "website", siteName: "DreamPulse", title: "DreamPulse", description: "Reliable workforce data for teams that run on trust." },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${geist.variable} ${schibsted.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        {/* Before first paint: mark returning page loads so the splash plays once per session. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem("dp.seen"))document.documentElement.classList.add("dp-seen");sessionStorage.setItem("dp.seen","1")}catch(e){}` }} />
        <Splash />
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
