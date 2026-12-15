import type { Metadata } from "next";
import Link from "next/link";
import { Eye, ShieldCheck, Users } from "lucide-react";
import { Button } from "@dreampulse/ui";
import { HeroPulse } from "@/components/hero-pulse";
import { Eyebrow, Shot, SplitHeading } from "@/components/marketing/blocks";
import { Showcase } from "@/components/marketing/showcase";
import { POSTS } from "@/lib/blog";

export const metadata: Metadata = {
  title: { absolute: "DreamPulse · Reliable workforce data for teams that run on trust" },
  description: "Attendance, project time and approvals in one transparent system. People see what is tracked. Humans stay in the loop.",
};

const FEATURES = ["Attendance", "Shifts", "Projects", "Approvals", "Leave", "Reports", "Devices"];
const STATS = [
  { value: "7 days", label: "Maximum screenshot retention, then deleted" },
  { value: "0", label: "Keystrokes, clipboard or browsing history collected" },
  { value: "100%", label: "Of tracking visible to the person being tracked" },
  { value: "3", label: "Desktop platforms: Windows, macOS, Linux" },
];
const PRINCIPLES = [
  { icon: Eye, title: "Transparent by default", body: "A visible tracking indicator, a clear list of what is collected, and a policy employees acknowledge before anything starts." },
  { icon: Users, title: "Humans stay in the loop", body: "Interaction is a signal, not a score. No automatic discipline, no leaderboards. Managers review, people can correct." },
  { icon: ShieldCheck, title: "Isolated per company", body: "Tenant isolation in the database, role-based access, two-step sign-in for admins and private storage with links that expire in a minute." },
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
        <div className="relative mx-auto max-w-[1200px] px-5 sm:px-8">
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
            <li key={f} style={{ opacity: 1 - i * 0.07 }} className="text-fg">
              {f}
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pb-24 sm:px-8">
        <dl className="grid gap-px overflow-hidden rounded-[18px] border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="bg-bg p-7">
              <dt className="sr-only">{s.label}</dt>
              <dd className="display text-5xl text-fg">{s.value}</dd>
              <dd className="mt-3 max-w-[200px] text-sm text-muted">{s.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <Eyebrow>Privacy by design</Eyebrow>
        <SplitHeading lead="We built the guardrails first." rest="Then the dashboards." className="mt-4 max-w-3xl" />
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {PRINCIPLES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="card p-7">
              <span className="grid size-11 place-items-center rounded-xl border border-primary/30 bg-copper text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-10 text-lg font-medium text-fg">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <SplitHeading lead="From the field." rest="The latest from DreamPulse." />
        <ul className="mt-12 grid gap-8 md:grid-cols-3">
          {POSTS.map((p) => (
            <li key={p.slug} className="border-t border-border pt-5">
              <p className="text-xs text-muted">{p.category}</p>
              <Link href={`/blog/${p.slug}`} className="mt-3 block text-lg leading-snug font-medium text-fg transition-colors hover:text-primary">
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] bg-[radial-gradient(60%_70%_at_50%_100%,rgba(250,100,54,.3),transparent_70%)]" aria-hidden="true" />
        <div className="relative mx-auto max-w-[900px] px-5 py-32 text-center sm:px-8">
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
