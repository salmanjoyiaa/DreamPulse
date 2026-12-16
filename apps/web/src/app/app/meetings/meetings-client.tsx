"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarX2, Copy, ExternalLink, MoreHorizontal, Pencil, Plus, Video } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FormDialogContent,
  Input,
  Select,
  Textarea,
  toast,
  type SelectOption,
} from "@dreampulse/ui";
import { QuickPerson } from "@/components/admin/employee-dialog";
import { CreatablePicker } from "@/components/admin/quick-create";
import { FormError } from "@/components/forms/form-error";
import { cancelMeeting, saveMeeting } from "@/lib/actions/meetings";

type Values = { title: string; agenda: string; link: string; date: string; time: string; minutes: number; people: string[] };
type Meeting = Values & { id: string };
type Shared = { companyId: string; people: SelectOption[]; defaults: { date: string; tz: string } };

const LENGTHS = [15, 30, 45, 60, 90, 120];
const lengthLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

function MeetingDialog({ companyId, people, defaults, meeting, open, onOpenChange }: Shared & { meeting?: Meeting; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const blank: Values = { title: "", agenda: "", link: "", date: defaults.date, time: "", minutes: 30, people: [] };
  const [v, setV] = useState<Values>(meeting ?? blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((x) => ({ ...x, [k]: val }));
  const lengths = LENGTHS.includes(v.minutes) ? LENGTHS : [...LENGTHS, v.minutes].sort((a, b) => a - b);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (o) return;
        setErrors({});
        setError(null);
        setV(meeting ?? blank);
      }}
    >
      <FormDialogContent
        icon={<Video />}
        title={meeting ? "Edit meeting" : "New meeting"}
        description={`Times are in ${defaults.tz.replace(/_/g, " ")}`}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" form="meeting-form" loading={pending}>
              {meeting ? "Save changes" : "Create and notify"}
            </Button>
          </>
        }
      >
        <form
          id="meeting-form"
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await saveMeeting({ company: companyId, id: meeting?.id, ...v });
              if (!r.ok) {
                setErrors(r.fieldErrors ?? {});
                setError(r.fieldErrors ? null : r.error);
                return;
              }
              toast.success(r.message ?? "Saved");
              setErrors({});
              if (!meeting) setV(blank);
              onOpenChange(false);
              router.refresh();
            });
          }}
        >
          <FormError message={error} />
          <Field label="Title" htmlFor="mt-title" error={errors.title}>
            <Input id="mt-title" value={v.title} onChange={(e) => set("title", e.target.value)} required minLength={2} maxLength={120} placeholder="Weekly team sync" autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Date" htmlFor="mt-date" error={errors.date} className="max-sm:col-span-2">
              <Input id="mt-date" type="date" value={v.date} min={meeting ? undefined : defaults.date} onChange={(e) => set("date", e.target.value)} required />
            </Field>
            <Field label="Starts" htmlFor="mt-time" error={errors.time}>
              <Input id="mt-time" type="time" value={v.time} onChange={(e) => set("time", e.target.value)} required />
            </Field>
            <Field label="Length" htmlFor="mt-len" error={errors.minutes}>
              <Select id="mt-len" value={String(v.minutes)} onValueChange={(x) => set("minutes", Number(x))} options={lengths.map((m) => ({ value: String(m), label: lengthLabel(m) }))} />
            </Field>
          </div>
          <Field
            label="Google Meet link"
            htmlFor="mt-link"
            error={errors.link}
            hint="Zoom and Teams links work too."
            trailing={
              <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                Create one in Google Meet <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            }
          >
            <Input id="mt-link" value={v.link} onChange={(e) => set("link", e.target.value)} required placeholder="meet.google.com/abc-defg-hij" inputMode="url" autoComplete="off" />
          </Field>
          <div>
            <CreatablePicker label="People" companyId={companyId} options={people} value={v.people} onChange={(p) => set("people", p)} create={QuickPerson} createLabel="New person" selectAll />
            {errors.people ? <p className="mt-2 text-xs text-danger">{errors.people}</p> : null}
          </div>
          <Field label="Agenda" htmlFor="mt-agenda" hint="Optional. Shown to everyone you add.">
            <Textarea id="mt-agenda" value={v.agenda} onChange={(e) => set("agenda", e.target.value)} rows={3} maxLength={1000} />
          </Field>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}

export function MeetingEditor({ startOpen, ...shared }: Shared & { startOpen?: boolean }) {
  const [open, setOpen] = useState(!!startOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New meeting
      </Button>
      <MeetingDialog {...shared} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function MeetingMenu({ meeting, ...shared }: Shared & { meeting: Meeting }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${meeting.title}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-48">
          <DropdownMenuItem onSelect={() => setEdit(true)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(meeting.link).then(() => toast.success("Link copied"))}>
            <Copy /> Copy link
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem tone="danger" onSelect={() => setCancel(true)}>
            <CalendarX2 /> Cancel meeting
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Mounted only while open, so it always starts from the saved values. */}
      {edit ? <MeetingDialog {...shared} meeting={meeting} open onOpenChange={setEdit} /> : null}
      <ConfirmDialog
        open={cancel}
        onOpenChange={setCancel}
        title={`Cancel ${meeting.title}?`}
        description="Everyone on it is told, and the link disappears from their dashboard."
        confirmLabel="Cancel meeting"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const r = await cancelMeeting({ id: meeting.id });
            setCancel(false);
            if (r.ok) {
              toast.success(r.message ?? "Cancelled");
              router.refresh();
            } else toast.error(r.error);
          })
        }
      />
    </>
  );
}
