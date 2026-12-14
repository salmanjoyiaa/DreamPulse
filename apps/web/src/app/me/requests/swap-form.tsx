"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Input, Select, Textarea, toast } from "@dreampulse/ui";
import { requestSwap } from "@/lib/actions/requests";

export function SwapRequestButton({ companyId, today, colleagues }: { companyId: string; today: string; colleagues: { user_id: string; full_name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(colleagues[0]?.user_id ?? "");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!colleagues.length}>
        <ArrowLeftRight /> Request a swap
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Request a shift swap" description="Your colleague and your admin both see the request. Your admin approves it.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await requestSwap({ company: companyId, counterpart: who, shift_date: date, note: note || undefined });
                if (res.ok) {
                  toast.success(res.message ?? "Sent");
                  setOpen(false);
                  router.refresh();
                } else toast.error(res.error);
              });
            }}
          >
            <Field label="Swap with" htmlFor="who">
              <Select id="who" value={who} onValueChange={setWho} options={colleagues.map((c) => ({ value: c.user_id, label: c.full_name }))} />
            </Field>
            <Field label="Shift date" htmlFor="date">
              <Input id="date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field label="Note" htmlFor="note" hint="Optional">
              <Textarea id="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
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
