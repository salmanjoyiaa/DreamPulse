"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Button, Logo, cn } from "@dreampulse/ui";

const LINKS = [
  { href: "/#product", label: "Product" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/what-we-collect", label: "What we collect" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={cn("sticky top-0 z-40 transition-colors", scrolled || open ? "border-b border-border bg-bg/85 backdrop-blur-md" : "border-b border-transparent")}>
      <nav className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-8" aria-label="Main">
        <div className="flex items-center gap-10">
          <Link href="/">
            <Logo size={32} />
          </Link>
          <ul className="hidden items-center gap-7 text-sm text-muted md:flex">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={cn("transition-colors hover:text-fg", pathname === l.href && "text-fg")}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden px-3 text-sm text-muted transition-colors hover:text-fg sm:inline">
            Log in
          </Link>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/demo">Book a demo</Link>
          </Button>
          <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>
      {open ? (
        <div id="site-menu" className="border-t border-border px-5 pb-6 md:hidden">
          <ul className="flex flex-col py-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block py-3 text-base text-fg">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/login" className="block py-3 text-base text-fg">
                Log in
              </Link>
            </li>
          </ul>
          <Button asChild className="w-full">
            <Link href="/demo">Book a demo</Link>
          </Button>
        </div>
      ) : null}
    </header>
  );
}
