"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Dialog, DialogContent, Field, Select, Textarea, toast } from "@dreampulse/ui";
import { requestPrivacy } from "@/lib/actions/requests";

export function PrivacyRequestButton({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"data_export" | "data_delete">("data_export");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New request
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="New privacy request" description="Your admin must respond. Deletion requests can be refused only where records must be kept by law, and the reason is shown to you.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await requestPrivacy({ company: companyId, kind, reason });
                if (res.ok) {
                  toast.success(res.message ?? "Sent");
                  setOpen(false);
                  setReason("");
                  router.refresh();
                } else toast.error(res.error);
              });
            }}
          >
            <Field label="Request" htmlFor="kind">
              <Select id="kind" value={kind} onValueChange={(v) => setKind(v as "data_export" | "data_delete")} options={[{ value: "data_export", label: "Export my data" }, { value: "data_delete", label: "Delete my data" }]} />
            </Field>
            <Field label="Details" htmlFor="details">
              <Textarea id="details" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} minLength={8} required />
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
