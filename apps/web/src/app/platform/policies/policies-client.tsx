"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, Field, Textarea, toast } from "@dreampulse/ui";
import { reviewPolicy } from "@/lib/actions/platform";

export function PolicyReview({ id, company }: { id: string; company: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const send = (approve: boolean) =>
    start(async () => {
      const r = await reviewPolicy({ id, approve, note: note || undefined });
      if (r.ok) {
        toast.success(r.message ?? "Done");
        setDeclining(false);
        router.refresh();
      } else toast.error(r.fieldErrors?.note ?? r.error);
    });
  return (
    <div className="flex shrink-0 gap-2">
      <Button variant="secondary" onClick={() => setDeclining(true)}>
        Send back
      </Button>
      <Button loading={pending && !declining} onClick={() => send(true)}>
        Approve
      </Button>
      <Dialog open={declining} onOpenChange={setDeclining}>
        <DialogContent title={`Send back to ${company}`} description="The company sees your note and can edit the draft.">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send(false); }}>
            <Field label="Note" htmlFor={`note-${id}`}>
              <Textarea id={`note-${id}`} value={note} onChange={(e) => setNote(e.target.value)} rows={3} required minLength={8} maxLength={500} autoFocus placeholder="A 5-minute interval is more than this team needs. Try 10 minutes." />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDeclining(false)}>Cancel</Button>
              <Button type="submit" loading={pending}>Send back</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
