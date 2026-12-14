"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ConfirmDialog, toast } from "@dreampulse/ui";
import { cancelRequest } from "@/lib/actions/requests";

export function CancelRequest({ table, id }: { table: "time_corrections" | "leave_requests" | "shift_swaps" | "privacy_requests"; id: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Cancel
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel this request?"
        description="Your admin will no longer see it in their queue."
        confirmLabel="Cancel request"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const res = await cancelRequest({ table, id });
            setOpen(false);
            if (res.ok) {
              toast.success("Request cancelled");
              router.refresh();
            } else toast.error(res.error);
          })
        }
      />
    </>
  );
}
