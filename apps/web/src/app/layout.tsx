import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Geist_Mono } from "next/font/google";
import { Splash } from "@/components/brand/splash";
import { Providers } from "@/components/providers";
import "./globals.css";

const familjen = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-familjen", display: "swap" });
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
  themeColor: "#0b0907",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${familjen.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <Splash />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
