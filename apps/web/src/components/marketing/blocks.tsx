import Image from "next/image";
import { cn } from "@dreampulse/ui";

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase", className)}>
      <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
      {children}
    </p>
  );
}

/** Two-tone display heading: first part bright, second part muted, as in the brand homepage. */
export function SplitHeading({ as: Tag = "h2", lead, rest, className }: { as?: "h1" | "h2"; lead: string; rest?: string; className?: string }) {
  return (
    <Tag className={cn("display text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.04] tracking-tight text-fg", className)}>
      {lead} {rest ? <span className="text-muted">{rest}</span> : null}
    </Tag>
  );
}

/** A real product screenshot in a glowing frame. */
export function Shot({ src, alt, priority, className }: { src: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <div className={cn("group relative", className)}>
      <div className="pointer-events-none absolute -inset-x-24 -bottom-32 top-1/4 bg-[radial-gradient(50%_50%_at_50%_60%,rgba(250,100,54,.28),transparent_70%)] transition-opacity duration-700 group-hover:opacity-100 sm:opacity-80" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] transition-[transform,border-color] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-translate-y-1.5 group-hover:border-white/20">
        <Image src={src} alt={alt} width={2400} height={1500} priority={priority} sizes="(min-width: 1200px) 1100px, 100vw" className="h-auto w-full" />
      </div>
    </div>
  );
}

export function PageIntro({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 -top-40 h-[420px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(250,100,54,.22),transparent_70%)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-[900px] px-5 pt-20 pb-14 text-center sm:px-8 sm:pt-28">
        {eyebrow ? <Eyebrow className="justify-center">{eyebrow}</Eyebrow> : null}
        <h1 className="display mt-4 text-[clamp(2.4rem,5.5vw,4.2rem)] leading-[1.02] tracking-tight text-fg">{title}</h1>
        {lead ? <div className="mx-auto mt-5 max-w-[640px] text-lg text-muted">{lead}</div> : null}
      </div>
    </section>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[720px] px-5 pb-24 sm:px-8 [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-fg [&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-fg [&_li]:mt-2 [&_p]:mt-4 [&_p]:leading-7 [&_p]:text-muted [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-muted">
      {children}
    </div>
  );
}
