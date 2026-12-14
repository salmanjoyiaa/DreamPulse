"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { parseHHMM, zonedTime } from "@dreampulse/core";
import { Button, Dialog, DialogContent, Field, Input, Select, Textarea, toast } from "@dreampulse/ui";
import { requestCorrection } from "@/lib/actions/requests";
import { FormError } from "./form-error";

type Kind = "missing_clock_out" | "add_time" | "change_project" | "overtime";
const KINDS: { value: Kind; label: string }[] = [
  { value: "add_time", label: "Add time I forgot to track" },
  { value: "missing_clock_out", label: "Fix a missing clock-out" },
  { value: "change_project", label: "Move a block to another project" },
  { value: "overtime", label: "Claim overtime" },
];

export type CorrectionDefaults = { kind?: Kind; work_date: string; time_entry?: string };

export function CorrectionDialog({
  open,
  onOpenChange,
  companyId,
  tz,
  projects,
  blocks,
  defaults,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  companyId: string;
  tz: string;
  projects: { id: string; name: string }[];
  blocks: { id: string; label: string }[];
  defaults: CorrectionDefaults;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<Kind>(defaults.kind ?? "add_time");
  const [date, setDate] = useState(defaults.work_date);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minutes, setMinutes] = useState("");
  const [project, setProject] = useState(projects[0]?.id ?? "");
  const [block, setBlock] = useState(defaults.time_entry ?? blocks[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const at = (hhmm: string) => (hhmm ? zonedTime(date, parseHHMM(hhmm), tz).toISOString() : undefined);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await requestCorrection({
        company: companyId,
        kind,
        work_date: date,
        started_at: kind === "add_time" ? at(from) : undefined,
        ended_at: kind === "add_time" || kind === "missing_clock_out" ? at(to) : undefined,
        project: kind === "add_time" || kind === "change_project" ? project || undefined : undefined,
        time_entry: kind === "change_project" || kind === "missing_clock_out" ? block || undefined : undefined,
        minutes: kind === "overtime" ? Number(minutes) : undefined,
        reason,
      });
      if (res.ok) {
        toast.success(res.message ?? "Sent");
        onOpenChange(false);
        router.refresh();
      } else {
        setFields(res.fieldErrors ?? {});
        setError(res.fieldErrors ? null : res.error);
      }
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Request a time correction" description="Your admin reviews it. Nothing changes until it is approved." className="max-w-lg">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <FormError message={error} />
          <Field label="What needs fixing?" htmlFor="kind">
            <Select id="kind" value={kind} onValueChange={(v) => setKind(v as Kind)} options={KINDS} />
          </Field>
          <Field label="Work date" htmlFor="work_date" error={fields.work_date}>
            <Input id="work_date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          {kind === "add_time" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="from" error={fields.started_at}>
                <Input id="from" type="time" value={from} onChange={(e) => setFrom(e.target.value)} required />
              </Field>
              <Field label="To" htmlFor="to" error={fields.ended_at}>
                <Input id="to" type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
              </Field>
            </div>
          ) : null}
          {kind === "missing_clock_out" ? (
            <Field label="When did you stop working?" htmlFor="to" error={fields.ended_at} hint={`Time in ${tz}`}>
              <Input id="to" type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
            </Field>
          ) : null}
          {kind === "overtime" ? (
            <Field label="Overtime minutes" htmlFor="minutes" error={fields.minutes}>
              <Input id="minutes" type="number" min={1} max={720} value={minutes} onChange={(e) => setMinutes(e.target.value)} required />
            </Field>
          ) : null}
          {kind === "change_project" || kind === "missing_clock_out" ? (
            blocks.length ? (
              <Field label={kind === "change_project" ? "Which block?" : "Open session"} htmlFor="block">
                <Select id="block" value={block} onValueChange={setBlock} options={blocks.map((b) => ({ value: b.id, label: b.label }))} />
              </Field>
            ) : (
              <p className="text-sm text-muted">No tracked blocks on that date.</p>
            )
          ) : null}
          {(kind === "add_time" || kind === "change_project") && projects.length ? (
            <Field label="Project" htmlFor="project" error={fields.project}>
              <Select id="project" value={project} onValueChange={setProject} options={projects.map((p) => ({ value: p.id, label: p.name }))} />
            </Field>
          ) : null}
          <Field label="Reason" htmlFor="reason" error={fields.reason} hint="Your admin sees this.">
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} required minLength={8} maxLength={500} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Send for approval
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
