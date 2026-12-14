import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays } from "@dreampulse/core";
import { Button } from "@dreampulse/ui";

/** Previous / this week / next week links that keep other query params. */
export function WeekNav({ path, weekStart, currentWeek, params = {} }: { path: string; weekStart: string; currentWeek: string; params?: Record<string, string> }) {
  const href = (w: string) => `${path}?${new URLSearchParams({ ...params, week: w }).toString()}`;
  const fmt = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="secondary" size="icon" aria-label="Previous week">
        <Link href={href(addDays(weekStart, -7))}>
          <ChevronLeft />
        </Link>
      </Button>
      <span className="min-w-[150px] text-center text-sm text-fg tabular">
        {fmt(weekStart)} – {fmt(addDays(weekStart, 6))}
      </span>
      <Button asChild variant="secondary" size="icon" aria-label="Next week">
        <Link href={href(addDays(weekStart, 7))} aria-disabled={weekStart >= currentWeek}>
          <ChevronRight />
        </Link>
      </Button>
      {weekStart !== currentWeek ? (
        <Button asChild variant="ghost" size="sm">
          <Link href={href(currentWeek)}>This week</Link>
        </Button>
      ) : null}
    </div>
  );
}
