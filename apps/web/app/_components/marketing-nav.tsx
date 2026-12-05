import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mnavg" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FA6436" />
          <stop offset="1" stopColor="#FAAC36" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#mnavg)" />
      <path
        d="M5.5 17h5l2.6-7.5 4.2 14 2.8-8.5 1.2 2H26.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MarketingNav({ absolute = false }: { absolute?: boolean }) {
  return (
    <nav
      className={`${
        absolute ? "absolute inset-x-0 top-0 z-10" : "relative border-b border-[color:var(--line)]"
      } flex h-[76px] items-center gap-10 px-6 md:px-10`}
    >
      <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <Logo />
        DreamPulse
      </Link>
      <Link href="/#product" className="hidden text-[14.5px] text-[color:var(--nav-muted)] md:inline">
        Product
      </Link>
      <Link href="/pricing" className="text-[14.5px] text-[color:var(--nav-muted)]">
        Pricing
      </Link>
      <Link href="/security" className="hidden text-[14.5px] text-[color:var(--nav-muted)] md:inline">
        Security
      </Link>
      <Link href="/faq" className="hidden text-[14.5px] text-[color:var(--nav-muted)] sm:inline">
        FAQ
      </Link>
      <div className="ml-auto flex items-center gap-4 md:gap-6">
        <ThemeToggle />
        <Link href="/login" className="text-[14.5px] text-[color:var(--nav-muted)]">
          Log in
        </Link>
        <Link href="/pricing#contact" className="btn !h-[38px] !px-[18px] !text-sm">
          Contact for pricing
        </Link>
      </div>
    </nav>
  );
}
