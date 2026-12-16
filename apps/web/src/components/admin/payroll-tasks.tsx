"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BellRing, Check } from "lucide-react";
import { Button, Chip, Panel, toast } from "@dreampulse/ui";
import { completePayReminder } from "@/lib/actions/payroll";
import type { PayrollTask } from "@/lib/payroll";

const STATE = { overdue: { label: "Overdue", tone: "danger" }, today: { label: "Today", tone: "primary" }, soon: { label: "Coming up", tone: "neutral" } } as const;

/** Payroll work that needs the admin: pay runs that are due, and their own weekly or monthly reminders. */
export function PayrollTasks({ tasks, className }: { tasks: PayrollTask[]; className?: string }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  if (!tasks.length) return null;
  return (
    <Panel className={className} title="Payroll reminders" action={<BellRing className="size-5 text-primary" aria-hidden="true" />}>
      <ul className="divide-y divide-border">
        {tasks.map((t) => (
          <li key={t.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-[220px]">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
                {t.title}
                <Chip tone={STATE[t.state].tone}>{STATE[t.state].label}</Chip>
              </p>
              <p className="mt-0.5 text-xs text-muted">{t.detail}</p>
            </div>
            {t.reminder ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                aria-label={`Mark done: ${t.title}`}
                onClick={() =>
                  go(async () => {
                    const r = await completePayReminder(t.reminder!);
                    if (r.ok) {
                      toast.success(r.message ?? "Done");
                      router.refresh();
                    } else toast.error(r.error);
                  })
                }
              >
                <Check /> Mark done
              </Button>
            ) : (
              <Button asChild size="sm" variant="secondary">
                <Link href={t.href} aria-label={`Open: ${t.title}`}>
                  Open <ArrowRight />
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
