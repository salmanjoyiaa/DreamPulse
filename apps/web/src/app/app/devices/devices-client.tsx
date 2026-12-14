"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ConfirmDialog, toast } from "@dreampulse/ui";
import { setDeviceStatus } from "@/lib/actions/review";

export function DeviceActions({ id, name, status }: { id: string; name: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const run = (s: "active" | "revoked") =>
    start(async () => {
      const r = await setDeviceStatus({ device: id, status: s });
      setConfirm(false);
      if (r.ok) {
        toast.success(r.message ?? "Saved");
        router.refresh();
      } else toast.error(r.error);
    });
  return (
    <div className="flex justify-end gap-2">
      {status !== "active" ? (
        <Button size="sm" loading={pending} onClick={() => run("active")}>
          {status === "revoked" ? "Restore" : "Approve"}
        </Button>
      ) : null}
      {status !== "revoked" ? (
        <Button size="sm" variant={status === "pending" ? "secondary" : "ghost"} onClick={() => setConfirm(true)}>
          {status === "pending" ? "Decline" : "Revoke"}
        </Button>
      ) : null}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Revoke ${name}?`} description="The desktop app on this computer stops tracking and cannot send data. Past data stays." confirmLabel="Revoke device" loading={pending} onConfirm={() => run("revoked")} />
    </div>
  );
}
