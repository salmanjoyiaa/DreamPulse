"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Checkbox, Dialog, DialogContent, Field, Input, Select, Textarea, toast } from "@dreampulse/ui";
import { requestLeave } from "@/lib/actions/requests";
import { FormError } from "@/components/forms/form-error";

export function LeaveRequestButton({ companyId, today, types }: { companyId: string; today: string; types: { id: string; name: string; notice: number }[] }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState(types[0]?.id ?? "");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [half, setHalf] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const notice = types.find((t) => t.id === type)?.notice ?? 0;

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!types.length}>
        <Plus /> Request leave
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Request leave" description="Weekends and company holidays are not counted.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              start(async () => {
                const res = await requestLeave({ company: companyId, leave_type: type, starts_on: from, ends_on: half ? from : to, half_day: half, reason });
                if (res.ok) {
                  toast.success(res.message ?? "Sent");
                  setOpen(false);
                  router.refresh();
                } else {
                  setFields(res.fieldErrors ?? {});
                  setError(res.fieldErrors ? null : res.error);
                }
              });
            }}
          >
            <FormError message={error} />
            <Field label="Type" htmlFor="leave-type" hint={notice ? `Needs ${notice} day${notice === 1 ? "" : "s"} notice` : undefined}>
              <Select id="leave-type" value={type} onValueChange={setType} options={types.map((t) => ({ value: t.id, label: t.name }))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="from" error={fields.starts_on}>
                <Input id="from" type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} required />
              </Field>
              <Field label="To" htmlFor="to" error={fields.ends_on}>
                <Input id="to" type="date" value={half ? from : to} min={from} disabled={half} onChange={(e) => setTo(e.target.value)} required />
              </Field>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-fg">
              <Checkbox checked={half} onChange={(e) => setHalf(e.target.checked)} /> Half day
            </label>
            <Field label="Note for your admin" htmlFor="reason" hint="Optional">
              <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Send request
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
