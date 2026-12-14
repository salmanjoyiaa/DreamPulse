"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, Field, Textarea, toast } from "@dreampulse/ui";
import { requestPrivacy } from "@/lib/actions/requests";

export function DeleteCaptureRequest({ companyId, captureId, pending }: { companyId: string; captureId: string; pending: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  if (pending) return <p className="mt-1.5 text-xs text-accent">Deletion requested</p>;
  return (
    <>
      <button className="mt-1.5 text-xs text-muted underline-offset-4 hover:text-fg hover:underline" onClick={() => setOpen(true)}>
        Request deletion
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Ask to delete this capture" description="For example if something personal was on screen. Your admin reviews it and the decision is recorded.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await requestPrivacy({ company: companyId, kind: "capture_delete", capture: captureId, reason });
                if (res.ok) {
                  toast.success(res.message ?? "Sent");
                  setOpen(false);
                  router.refresh();
                } else toast.error(res.error);
              });
            }}
            className="space-y-4"
          >
            <Field label="Why?" htmlFor={`r-${captureId}`}>
              <Textarea id={`r-${captureId}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} minLength={8} required />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                Send request
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
