"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Spinner, Textarea, Tooltip, toast } from "@dreampulse/ui";
import { review } from "@/lib/actions/review";

/** Approve / Decline pair. Declining asks for a reason, which the requester sees. */
export function ReviewButtons({ kind, id, size = "sm", approveLabel = "Approve", compact, who }: { kind: "leave" | "correction" | "swap" | "privacy"; id: string; size?: "sm" | "md"; approveLabel?: string; /** Icon-only pair for tight lists; needs `who` for the accessible names. */ compact?: boolean; who?: string }) {
  const [pending, start] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const router = useRouter();
  const send = (approve: boolean) =>
    start(async () => {
      const res = await review({ kind, id, approve, note: approve ? undefined : note });
      if (res.ok) {
        toast.success(res.message ?? "Done");
        setDeclining(false);
        router.refresh();
      } else toast.error(res.error);
    });
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {compact ? (
        <>
          <Tooltip content="Decline">
            <Button size="icon-sm" variant="secondary" onClick={() => setDeclining(true)} disabled={pending} aria-label={`Decline request from ${who ?? "this person"}`} className="hover:border-danger/40 hover:bg-danger/12 hover:text-[#ff8fae]">
              <X />
            </Button>
          </Tooltip>
          <Tooltip content={approveLabel}>
            <Button size="icon-sm" variant="success" onClick={() => send(true)} disabled={pending} aria-label={`Approve request from ${who ?? "this person"}`}>
              {pending && !declining ? <Spinner /> : <Check />}
            </Button>
          </Tooltip>
        </>
      ) : (
        <>
          <Button size={size} variant="secondary" onClick={() => setDeclining(true)} disabled={pending}>
            Decline
          </Button>
          <Button size={size} onClick={() => send(true)} loading={pending && !declining}>
            {approveLabel}
          </Button>
        </>
      )}
      <Dialog open={declining} onOpenChange={setDeclining}>
        <DialogContent title="Decline this request?" description="The person sees your reason.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              send(false);
            }}
          >
            <Field label="Reason" htmlFor={`decline-${id}`}>
              <Textarea id={`decline-${id}`} value={note} onChange={(e) => setNote(e.target.value)} rows={3} minLength={3} required autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDeclining(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={pending}>
                Decline
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
