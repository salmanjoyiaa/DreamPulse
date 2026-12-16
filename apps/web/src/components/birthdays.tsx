import Link from "next/link";
import { Cake, PartyPopper } from "lucide-react";
import { Avatar, Button, Panel } from "@dreampulse/ui";
import { fmtDate } from "@/lib/labels";
import type { Birthday } from "@/lib/data/birthdays";

/** The birthday person's own card: a wish from their company, signed by the admin. */
export function MyBirthdayWish({ name, from, company }: { name: string; from: string | null; company: string }) {
  return (
    <section aria-label="Birthday wish" className="dp-birthday relative mb-5 overflow-hidden rounded-[18px] border border-primary/30 bg-[linear-gradient(120deg,rgba(250,100,54,.2),rgba(250,172,54,.1)_55%,rgba(167,139,250,.12))] p-5 sm:p-6">
      <span className="dp-confetti" aria-hidden="true" />
      <div className="relative flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/20 text-primary">
          <Cake className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="display text-xl text-fg sm:text-2xl">Happy birthday, {name.split(" ")[0]}!</p>
          <p className="mt-1.5 max-w-[60ch] text-sm text-muted">
            Everyone at {company} wishes you a wonderful day and a great year ahead. Thank you for all you do.
          </p>
          <p className="mt-3 text-sm text-fg">
            — {from ?? "Your team"}
            <span className="text-muted">, {company}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Today's birthdays for colleagues and admins, plus the week ahead. */
export function BirthdaysPanel({ list, me, admin, className, missingOwn }: { list: Birthday[]; me: string; admin: boolean; className?: string; missingOwn?: boolean }) {
  const today = list.filter((b) => b.daysAway === 0 && b.userId !== me);
  const soon = list.filter((b) => b.daysAway > 0);
  if (!today.length && !soon.length && !missingOwn) return null;
  return (
    <Panel
      className={className}
      title={today.length ? (today.length === 1 ? `Today is ${today[0]!.name.split(" ")[0]}’s birthday` : `${today.length} birthdays today`) : "Birthdays this week"}
      subtitle={today.length ? (admin ? "Wish them a happy birthday. Your wish is already on their dashboard, signed by your company." : "Don’t forget to wish them a happy birthday!") : undefined}
      action={today.length ? <PartyPopper className="size-5 text-primary" aria-hidden="true" /> : <Cake className="size-5 text-muted" aria-hidden="true" />}
    >
      {today.length ? (
        <ul className="mb-4 flex flex-wrap gap-3">
          {today.map((b) => (
            <li key={b.userId} className="flex items-center gap-3 rounded-[14px] border border-primary/25 bg-primary/[.07] py-2 pr-4 pl-2">
              <Avatar name={b.name} src={b.avatar} size={36} />
              <span>
                <span className="block text-sm font-medium text-fg">{b.name}</span>
                <span className="block text-xs text-primary">Birthday today 🎉</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {soon.length ? (
        <ul className="divide-y divide-border">
          {soon.map((b) => (
            <li key={b.userId} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar name={b.name} src={b.avatar} size={28} />
                <span className="truncate text-fg">{b.userId === me ? "You" : b.name}</span>
              </span>
              <span className="shrink-0 text-muted tabular">
                {fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" })} · {b.daysAway === 1 ? "tomorrow" : `in ${b.daysAway} days`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {missingOwn ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-dashed border-border-strong px-4 py-3 text-sm text-muted">
          Add your date of birth so your team can celebrate with you.
          <Button asChild size="sm" variant="secondary">
            <Link href="/account">Add birthday</Link>
          </Button>
        </div>
      ) : null}
    </Panel>
  );
}
