import Link from "next/link";
import { Lock } from "lucide-react";
import { PLAN_FEATURES } from "@dreampulse/config";
import { Button, Panel } from "@dreampulse/ui";

/** Shown when a page needs a feature the company's plan does not include. */
export function FeatureLocked({ feature, admin, home }: { feature?: string; admin: boolean; home: string }) {
  const label = (feature && PLAN_FEATURES[feature]?.label) || "This feature";
  return (
    <Panel className="mx-auto mt-10 max-w-lg text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/12 text-primary">
        <Lock className="size-5" aria-hidden />
      </span>
      <h1 className="text-xl font-semibold text-fg">{label} is not on your plan</h1>
      <p className="mt-2 text-sm text-muted">
        {admin
          ? "Upgrade the plan or ask DreamPulse to switch this feature on for your company."
          : "Your company has not switched this on. Ask your admin if you need it."}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild variant="secondary">
          <Link href={home}>Back to dashboard</Link>
        </Button>
        {admin ? (
          <Button asChild>
            <Link href="/pricing">Compare plans</Link>
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}
