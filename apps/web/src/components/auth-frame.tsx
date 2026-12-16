import Link from "next/link";
import { Logo } from "@dreampulse/ui";
import { HeroPulse } from "./hero-pulse";

/** Split layout for sign-in and account flows: brand panel left, form right. */
export function AuthFrame({ title, description, children, footer }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-bg-raised lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(250,100,54,.16),transparent_60%)]" aria-hidden="true" />
        <div className="relative px-12 pt-10">
          <Link href="/">
            <Logo subline="Workforce time you can trust" />
          </Link>
        </div>
        <div className="relative mt-auto px-12 pb-6">
          <p className="display max-w-md text-[40px] leading-[1.05] text-fg">Time you can trust, tracking people can see.</p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            <li>Employees see every capture taken of their screen.</li>
            <li>Captures stay inside the work window and expire after 7 days.</li>
            <li>Breaks and private windows are never captured.</li>
          </ul>
        </div>
        <HeroPulse className="relative mb-10 h-28 w-full opacity-90" />
      </aside>
      <main id="main" className="flex flex-col px-6 py-10 sm:px-12">
        <div className="lg:hidden">
          <Link href="/">
            <Logo size={34} />
          </Link>
        </div>
        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <h1 className="display text-3xl text-fg">{title}</h1>
          {description ? <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p> : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8 text-sm text-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
