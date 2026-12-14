import Link from "next/link";
import { Logo } from "@dreampulse/ui";

const COLUMNS = [
  { title: "Product", links: [["Attendance", "/#attendance"], ["Project time", "/#projects"], ["Administration", "/#control"], ["Pricing", "/pricing"]] },
  { title: "Trust", links: [["Security", "/security"], ["What we collect", "/what-we-collect"], ["Privacy policy", "/legal/privacy"], ["Terms", "/legal/terms"]] },
  { title: "Company", links: [["Book a demo", "/demo"], ["Blog", "/blog"], ["Log in", "/login"]] },
] as const;

export function SiteFooter({ email }: { email?: string }) {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo size={32} />
          <p className="mt-4 max-w-xs text-sm text-muted">Reliable workforce data for teams that run on trust.</p>
          {email ? (
            <a href={`mailto:${email}`} className="mt-4 inline-block text-sm text-fg underline-offset-4 hover:text-primary hover:underline">
              {email}
            </a>
          ) : null}
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-sm font-medium text-fg">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="transition-colors hover:text-fg">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 border-t border-border px-5 py-6 text-xs text-faint sm:flex-row sm:justify-between sm:px-8">
        <p>© {new Date().getFullYear()} Dream Stays. All rights reserved.</p>
        <p>
          <Link href="/legal/terms" className="hover:text-fg">Terms</Link> · <Link href="/legal/privacy" className="hover:text-fg">Privacy</Link>
        </p>
      </div>
    </footer>
  );
}
