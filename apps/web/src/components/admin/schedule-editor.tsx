"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Input, Segmented, Select, toast } from "@dreampulse/ui";
import { setPersonSchedule } from "@/lib/actions/org";
import { ShiftFields, type ShiftValues } from "@/components/admin/shift-fields";

type Mode = "shift" | "custom" | "none";

/** Change one employee's working hours: a company shift, their own hours, or no schedule. */
export function ScheduleEditor({ companyId, userId, name, today, shifts, currentShift, personal }: {
  companyId: string; userId: string; name: string; today: string;
  shifts: { value: string; label: string }[]; currentShift: string | null; personal: ShiftValues | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const first = name.split(" ")[0];
  const onPersonal = !!personal && !shifts.some((s) => s.value === currentShift);
  const [mode, setMode] = useState<Mode>(onPersonal ? "custom" : currentShift ? "shift" : shifts.length ? "shift" : "custom");
  const [shift, setShift] = useState(currentShift && !onPersonal ? currentShift : (shifts[0]?.value ?? ""));
  const [hours, setHours] = useState<ShiftValues>(personal ?? { name: `${first}’s hours`, starts_at: "09:00", ends_at: "17:30", break_minutes: 30, weekdays: [1, 2, 3, 4, 5] });
  const [from, setFrom] = useState(today);

  const save = () =>
    start(async () => {
      const base = { company: companyId, user: userId, from };
      const r = await setPersonSchedule(mode === "shift" ? { ...base, mode, shift } : mode === "custom" ? { ...base, mode, ...hours } : { ...base, mode });
      if (!r.ok) return void toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0]! : r.error);
      toast.success(r.message ?? "Saved");
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <CalendarClock /> Change timetable
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`${first}’s timetable`} description="Sets the daily goal, late arrivals and expected hours. Times are in the company time zone.">
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Segmented
              aria-label="Kind of timetable"
              value={mode}
              onValueChange={(m) => setMode(m as Mode)}
              items={[
                { value: "shift", label: "Company shift", disabled: !shifts.length },
                { value: "custom", label: "Own hours" },
                { value: "none", label: "No schedule" },
              ]}
            />
            {mode === "shift" ? (
              <Field label="Shift" htmlFor="sched-shift">
                <Select id="sched-shift" value={shift} onValueChange={setShift} options={shifts} />
              </Field>
            ) : mode === "custom" ? (
              <ShiftFields value={hours} onChange={setHours} idPrefix="sched" />
            ) : (
              <p className="rounded-[12px] border border-border bg-surface-2 px-4 py-3 text-sm text-muted">
                {first} keeps tracking time, but without a daily goal or late arrivals.
              </p>
            )}
            <Field label="Starting" htmlFor="sched-from" hint="Earlier days keep the timetable they had.">
              <Input id="sched-from" type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} required />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={pending}>Save timetable</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
