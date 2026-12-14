"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button, toast } from "@dreampulse/ui";
import { runJobNow } from "@/lib/actions/platform";

export function RunJob({ id }: { id: "capture_retention" | "attendance_rollup" | "stale_devices" | "health" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await runJobNow({ id });
          if (r.ok) {
            toast.success(`${id} finished`, { description: Object.entries(r.data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : String(v)}`).join(" · ") });
            router.refresh();
          } else toast.error(r.error);
        })
      }
    >
      <Play /> Run now
    </Button>
  );
}
