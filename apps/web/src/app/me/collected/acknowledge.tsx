"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, toast } from "@dreampulse/ui";
import { acknowledgePolicy } from "@/lib/actions/requests";

export function AcknowledgeButton({ policyId }: { policyId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      size="sm"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await acknowledgePolicy({ policy: policyId });
          if (res.ok) {
            toast.success(res.message ?? "Recorded");
            router.refresh();
          } else toast.error(res.error);
        })
      }
    >
      I have read this
    </Button>
  );
}
