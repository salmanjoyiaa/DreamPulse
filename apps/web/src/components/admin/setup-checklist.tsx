import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Progress, cn } from "@dreampulse/ui";
import type { SetupStep } from "@/lib/data/setup";

/** Shown on the admin dashboard until the company has people, projects, shifts, a policy and a computer. */
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done)?.id;
  return (
    <section className="card mb-4 overflow-hidden" aria-labelledby="setup-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 pt-5 pb-4">
        <div>
          <h2 id="setup-title" className="text-[14.5px] font-semibold tracking-[-0.01em] text-fg">Set up your workspace</h2>
          <p className="mt-0.5 text-[12.5px] text-muted">The dashboard fills in as you finish these.</p>
        </div>
        <div className="flex w-44 items-center gap-3">
          <Progress value={done} max={steps.length} height={4} label="Setup steps done" />
          <span className="shrink-0 text-xs text-muted tabular">
            {done} of {steps.length}
          </span>
        </div>
      </div>
      <ol className="grid border-t border-border sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.id} className="border-b border-border last:border-b-0 sm:border-r sm:last:border-r-0 lg:border-b-0">
            <Link href={s.href} className={cn("group flex h-full flex-col gap-2 p-4 outline-none transition-colors hover:bg-white/[.04] focus-visible:bg-white/[.06]", s.id === next && "bg-primary/[.07]")}>
              <span className="flex items-center justify-between">
                <span className={cn("grid size-5 place-items-center rounded-full border", s.done ? "border-success/40 bg-success/15 text-success" : "border-border-strong text-transparent")}>
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                {s.done ? null : <ArrowRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />}
              </span>
              <span className={cn("text-[13.5px] font-medium", s.done ? "text-muted line-through decoration-white/20" : "text-fg")}>
                {s.title}
                <span className="sr-only">{s.done ? " (done)" : ""}</span>
              </span>
              <span className="text-xs leading-relaxed text-muted">{s.detail}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
