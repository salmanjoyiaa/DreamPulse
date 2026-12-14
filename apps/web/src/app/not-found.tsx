import Link from "next/link";
import { Button, Logo } from "@dreampulse/ui";
import { HeroPulse } from "@/components/hero-pulse";

export default function NotFound() {
  return (
    <main id="main" className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-6">
      <HeroPulse className="pointer-events-none absolute inset-x-0 top-1/2 h-24 w-full -translate-y-1/2 opacity-20" />
      <div className="relative max-w-md text-center">
        <Link href="/" className="inline-block">
          <Logo size={36} />
        </Link>
        <p className="mt-10 font-mono text-sm text-primary">404</p>
        <h1 className="display mt-2 text-4xl text-fg">This page flatlined.</h1>
        <p className="mt-3 text-muted">The link may be old, or the page moved. Nothing you did was recorded.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild>
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/login">Log in</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
