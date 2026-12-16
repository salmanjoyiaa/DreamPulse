import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { AvatarStack, EmptyState, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { requireArea } from "@/lib/session";
import { AssignShift, ShiftEditor } from "./shifts-client";

export const metadata: Metadata = { title: "Shifts" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

function length(start: string, end: string, brk: number) {
  const [sh, sm] = start.split(":").map(Number) as [number, number];
  const [eh, em] = end.split(":").map(Number) as [number, number];
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60;
  const paid = mins - brk;
  return `${Math.floor(paid / 60)}h${paid % 60 ? ` ${paid % 60}m` : ""}`;
}

export default async function ShiftsPage() {
  const { supabase, company } = await requireArea("app", "/app/shifts");
  const C = company.company_id;
  const [members, shifts, assignments] = await Promise.all([
    loadMembers(supabase, C, { tracked: true }),
    supabase.from("shifts").select("*").eq("company_id", C).order("starts_at"),
    supabase.from("shift_assignments").select("user_id, shift_id").eq("company_id", C).is("effective_to", null),
  ]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  // Personal timetables (one person's own hours) are edited on that person's page.
  const personal = (shifts.data ?? []).filter((x) => (x as { personal_for?: string | null }).personal_for);
  const sharedShifts = (shifts.data ?? []).filter((x) => !(x as { personal_for?: string | null }).personal_for);
  const onShift = (id: string) => (assignments.data ?? []).filter((a) => a.shift_id === id && nameOf.has(a.user_id)).map((a) => a.user_id);
  const unassigned = members.filter((m) => !(assignments.data ?? []).some((a) => a.user_id === m.user_id));
  const memberOptions = members.map((m) => ({ value: m.user_id, label: m.name }));

  return (
    <>
      <PageHeader title="Shifts" description="Scheduled hours set the daily goal, late arrivals and coverage." actions={<ShiftEditor companyId={C} />} />
      {unassigned.length ? (
        <p className="mb-5 rounded-[12px] border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-fg">
          {unassigned.length} {unassigned.length === 1 ? "person has" : "people have"} no shift: {unassigned.slice(0, 4).map((m) => m.name).join(", ")}
          {unassigned.length > 4 ? ` and ${unassigned.length - 4} more` : ""}. Without one, their day has no goal and lateness is not tracked.
        </p>
      ) : null}
      {sharedShifts.length === 0 ? (
        <Panel>
          <EmptyState icon={<CalendarClock />} title="No shifts yet" description="Create a shift to set working hours." />
        </Panel>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {sharedShifts.map((s) => {
            const people = onShift(s.id);
            return (
              <li key={s.id} className="card flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-fg">{s.name}</p>
                    <p className="display mt-2 text-3xl text-fg">
                      {s.starts_at.slice(0, 5)}
                      <span className="text-muted">–</span>
                      {s.ends_at.slice(0, 5)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {length(s.starts_at, s.ends_at, s.break_minutes)} paid · {s.break_minutes} min break
                    </p>
                  </div>
                  <ShiftEditor companyId={C} shift={{ id: s.id, name: s.name, starts_at: s.starts_at.slice(0, 5), ends_at: s.ends_at.slice(0, 5), break_minutes: s.break_minutes, weekdays: s.weekdays }} />
                </div>
                <div className="mt-4 flex gap-1" aria-label={`Works ${ORDER.filter((d) => s.weekdays.includes(d)).map((d) => DAYS[d]).join(", ")}`}>
                  {ORDER.map((d) => (
                    <span key={d} aria-hidden="true" className={cn("grid h-7 flex-1 place-items-center rounded-md text-[11px]", s.weekdays.includes(d) ? "bg-copper text-fg" : "bg-surface-2 text-faint")}>
                      {DAYS[d]}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <span className="flex items-center gap-3">
                    <AvatarStack names={people.map((u) => nameOf.get(u)!)} max={5} size={26} />
                    <span className="text-xs text-muted">{people.length} people</span>
                  </span>
                  <AssignShift companyId={C} shiftId={s.id} shiftName={s.name} members={memberOptions} current={people} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    {personal.length ? (
        <Panel className="mt-5" title="Own hours" subtitle="People with a personal timetable. Change it on their page.">
          <ul className="divide-y divide-border">
            {personal.map((p) => {
              const uid = (p as { personal_for?: string | null }).personal_for!;
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                  <a href={`/app/people/${uid}`} className="text-fg underline-offset-4 hover:underline">{nameOf.get(uid) ?? p.name}</a>
                  <span className="text-muted tabular">
                    {p.starts_at.slice(0, 5)}–{p.ends_at.slice(0, 5)} · {ORDER.filter((d) => p.weekdays.includes(d)).map((d) => DAYS[d]).join(" ")}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}
