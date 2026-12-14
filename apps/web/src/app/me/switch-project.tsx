"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, toast } from "@dreampulse/ui";
import { clockIn, resumeWork } from "@/lib/actions/time";

export function SwitchProject({ companyId, projectId, working, clockedIn }: { companyId: string; projectId: string; working: boolean; clockedIn: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = clockedIn ? await resumeWork({ company: companyId, project: projectId }) : await clockIn({ company: companyId, project: projectId });
          if (res.ok) {
            toast.success(working ? "Switched project" : clockedIn ? "Back to work" : "Clocked in");
            router.refresh();
          } else toast.error(res.error);
        })
      }
    >
      {clockedIn ? "Switch" : "Start"}
    </Button>
  );
}
