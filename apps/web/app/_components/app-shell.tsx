import Link from "next/link";
import { ReactNode } from "react";

type NavItem = { href: string; label: string };

const primaryNav: NavItem[] = [
  { href: "/platform", label: "Platform" },
  { href: "/admin", label: "Admin" },
  { href: "/dashboard", label: "My Work" },
  { href: "/chat", label: "Assistant" },
];

export function AppShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[color:var(--line)] bg-[color:rgba(15,12,10,0.95)] backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="text-lg font-semibold">DreamPulse</div>
          <nav className="flex items-center gap-2">
            {primaryNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-sm border border-transparent px-3 py-1.5 text-sm text-[color:var(--muted)] transition hover:border-white/15 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-6 py-8">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm text-[color:var(--muted)]">{subtitle}</p> : null}
        {children}
      </section>
    </main>
  );
}
