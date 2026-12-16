import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Eye, ShieldCheck, Users } from "lucide-react";
import { Button } from "@dreampulse/ui";
import { HeroPulse } from "@/components/hero-pulse";
import { Eyebrow, Shot, SplitHeading } from "@/components/marketing/blocks";
import { Showcase } from "@/components/marketing/showcase";
import { Spotlight } from "@/components/marketing/spotlight";
import { POSTS } from "@/lib/blog";

export const metadata: Metadata = {
  title: { absolute: "DreamPulse · Reliable workforce data for teams that run on trust" },
  description: "Attendance, project time and approvals in one transparent system. People see what is tracked. Humans stay in the loop.",
};

const FEATURES = [
  { name: "Attendance", href: "/#product" },
  { name: "Shifts", href: "/#product" },
  { name: "Projects", href: "/#product" },
  { name: "Approvals", href: "/#product" },
  { name: "Leave", href: "/#product" },
  { name: "Payroll", href: "/pricing" },
  { name: "Reports", href: "/#product" },
];
const STATS = [
  { value: "30 days", label: "Longest screenshot retention, then deleted for good" },
  { value: "0", label: "Keystrokes, clipboard or browsing history collected" },
  { value: "100%", label: "Of their own data visible to every employee" },
  { value: "3", label: "Desktop platforms: Windows, macOS, Linux" },
];
const PRINCIPLES = [
  { icon: Eye, title: "Transparent by default", body: "Employees agree once, before anything is recorded, and see everything collected about them, screenshots included, in their own dashboard." },
  { icon: Users, title: "Humans stay in the loop", body: "Interaction is a signal, not a score. No automatic discipline, no leaderboards. Managers review, people can correct." },
  { icon: ShieldCheck, title: "Isolated per company", body: "Tenant isolation in the database, role-based access, two-step sign-in for admins and private storage with short-lived links." },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 -top-24 h-[640px] bg-[radial-gradient(55%_55%_at_50%_0%,rgba(250,100,54,.28),transparent_70%)]" aria-hidden="true" />
        <HeroPulse className="pointer-events-none absolute inset-x-0 top-0 h-24 w-full opacity-70" />
        <div className="relative mx-auto max-w-[980px] px-5 pt-24 pb-16 text-center sm:px-8 sm:pt-32">
          <h1 className="display text-[clamp(2.6rem,6.4vw,5rem)] leading-[1.02] tracking-tight text-fg">Reliable workforce data for teams that run on trust.</h1>
          <p className="mx-auto mt-6 max-w-[600px] text-lg text-muted">DreamPulse brings attendance, project time and approvals into one transparent system. People see what is tracked. Humans stay in the loop.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/demo">Book a demo</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/what-we-collect">See what we collect</Link>
            </Button>
          </div>
        </div>
        <div className="dp-reveal relative mx-auto max-w-[1200px] px-5 sm:px-8">
          <Shot src="/marketing/admin-dashboard.webp" alt="DreamPulse admin dashboard: people on shift, on-time arrivals, hours today, attendance and coverage chart, live status" priority />
        </div>
        <p className="mx-auto mt-14 max-w-[1200px] px-5 text-center text-sm text-muted sm:px-8">
          Built for property management, short-stay and hospitality operations teams, in the office and remote.
        </p>
      </section>

      <div className="relative mt-10 border-t border-border/60">
        <div className="mx-auto max-w-[1280px] px-5 pt-24 text-center sm:px-8">
          <Eyebrow>Product tour</Eyebrow>
          <SplitHeading lead="One system, five views." rest="Scroll through a working day." className="mx-auto mt-4 max-w-3xl" />
        </div>
        <Showcase />
      </div>

      <section className="mx-auto grid max-w-[1200px] gap-10 border-t border-border px-5 py-24 sm:px-8 md:grid-cols-[1fr_1.3fr] md:items-center">
        <h2 className="display max-w-xs text-3xl leading-tight text-fg">Everything your workforce does, in one place.</h2>
        <ul className="display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.08] tracking-tight" aria-label="Modules">
          {FEATURES.map((f, i) => (
            <li key={f.name} style={{ opacity: 1 - i * 0.07 }} className="transition-opacity duration-300 hover:!opacity-100">
              <Link href={f.href} className="group inline-flex items-center gap-4 text-fg transition-[color,transform] duration-300 ease-out hover:translate-x-2 hover:text-primary">
                {f.name}
                <ArrowRight className="size-[0.6em] -translate-x-3 opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pb-24 sm:px-8">
        <dl className="dp-reveal grid gap-px overflow-hidden rounded-[18px] border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <Spotlight key={s.label} className="bg-bg p-7 transition-colors duration-300 hover:bg-surface">
              <dt className="sr-only">{s.label}</dt>
              <dd className="display text-5xl text-fg">{s.value}</dd>
              <dd className="mt-3 max-w-[200px] text-sm text-muted">{s.label}</dd>
            </Spotlight>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <Eyebrow>Privacy by design</Eyebrow>
        <SplitHeading lead="We built the guardrails first." rest="Then the dashboards." className="mt-4 max-w-3xl" />
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {PRINCIPLES.map(({ icon: Icon, title, body }) => (
            <Spotlight as="li" key={title} className="card dp-reveal group p-7 transition-[transform,border-color] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-1 hover:border-primary/30">
              <span className="grid size-11 place-items-center rounded-xl border border-primary/30 bg-copper text-primary transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-10 text-lg font-medium text-fg">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{body}</p>
            </Spotlight>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <SplitHeading lead="From the field." rest="The latest from DreamPulse." />
        <ul className="mt-12 grid gap-8 md:grid-cols-3">
          {POSTS.map((p) => (
            <li key={p.slug} className="dp-reveal group relative pt-5">
              <span className="absolute inset-x-0 top-0 h-px bg-border" aria-hidden="true" />
              <span className="absolute top-0 left-0 h-px w-0 bg-primary transition-[width] duration-500 ease-out group-hover:w-full" aria-hidden="true" />
              <p className="text-xs text-muted">{p.category}</p>
              <Link href={`/blog/${p.slug}`} className="mt-3 flex items-start justify-between gap-3 text-lg leading-snug font-medium text-fg transition-colors after:absolute after:inset-0 group-hover:text-primary">
                {p.title}
                <ArrowUpRight className="mt-1 size-4 shrink-0 text-faint transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] bg-[radial-gradient(60%_70%_at_50%_100%,rgba(250,100,54,.3),transparent_70%)]" aria-hidden="true" />
        <div className="dp-reveal relative mx-auto max-w-[900px] px-5 py-32 text-center sm:px-8">
          <h2 className="display text-[clamp(2.6rem,6vw,4.6rem)] leading-none tracking-tight text-fg">Time you can trust.</h2>
          <p className="mx-auto mt-5 max-w-md text-lg text-muted">Book a demo and see how DreamPulse brings clarity to your workforce.</p>
          <Button asChild size="lg" className="mt-8">
            <Link href="/demo">Book a demo</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
