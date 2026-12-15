"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, CircleDollarSign, CircleOff, X } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Segmented, Textarea, toast } from "@dreampulse/ui";
import { review } from "@/lib/actions/review";

/**
 * Approve as paid or unpaid (with an optional note), or decline with a reason. The decision, the
 * paid/unpaid choice and the note are stored on the request and shown to the employee.
 */
export function LeaveDecision({ id, who, days, defaultPaid, typeName }: { id: string; who: string; days: number; defaultPaid: boolean; typeName: string }) {
  const [mode, setMode] = useState<null | "approve" | "decline">(null);
  const [paid, setPaid] = useState<"paid" | "unpaid">(defaultPaid ? "paid" : "unpaid");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const submit = () =>
    start(async () => {
      const approve = mode === "approve";
      const res = await review({ kind: "leave", id, approve, paid: approve ? paid === "paid" : undefined, note: note.trim() || undefined });
      if (res.ok) {
        toast.success(res.message ?? "Done");
        setMode(null);
        setNote("");
        router.refresh();
      } else toast.error(res.fieldErrors?.note ?? res.error);
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="md" variant="secondary" onClick={() => setMode("decline")}>
        <X /> Decline
      </Button>
      <Button size="md" onClick={() => setMode("approve")}>
        <BadgeCheck /> Review &amp; approve
      </Button>
      <Dialog open={mode !== null} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent
          title={mode === "approve" ? `Approve ${who}’s leave` : `Decline ${who}’s leave`}
          description={mode === "approve" ? `${days} working day${days === 1 ? "" : "s"} of ${typeName}. Choose how it’s recorded for payroll.` : "The employee sees your reason."}
        >
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {mode === "approve" ? (
              <>
                <Segmented
                  aria-label="Pay status"
                  value={paid}
                  onValueChange={(v) => setPaid(v as "paid" | "unpaid")}
                  items={[
                    { value: "paid", label: "Paid leave" },
                    { value: "unpaid", label: "Unpaid leave" },
                  ]}
                />
                <p className="flex items-start gap-2 rounded-lg bg-surface-2 p-3 text-xs text-muted">
                  {paid === "paid" ? <CircleDollarSign className="size-4 shrink-0 text-success" aria-hidden="true" /> : <CircleOff className="size-4 shrink-0" aria-hidden="true" />}
                  {paid === "paid"
                    ? `Counts against the ${typeName} balance and is paid as normal.`
                    : "Not paid and does not use the paid balance. Shows as unpaid in the leave register and payroll exports."}
                </p>
              </>
            ) : null}
            <Field label={mode === "approve" ? "Note to the employee" : "Reason"} htmlFor={`leave-note-${id}`} hint={mode === "approve" ? "Optional" : undefined}>
              <Textarea id={`leave-note-${id}`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} required={mode === "decline"} minLength={mode === "decline" ? 3 : undefined} maxLength={500} autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setMode(null)}>
                Cancel
              </Button>
              <Button type="submit" variant={mode === "decline" ? "danger" : "primary"} loading={pending}>
                {mode === "decline" ? "Decline request" : `Approve as ${paid}`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
