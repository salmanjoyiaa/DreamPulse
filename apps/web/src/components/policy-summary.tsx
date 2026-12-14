import { Check, X } from "lucide-react";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { minSec } from "@dreampulse/core";
import type { Row } from "@dreampulse/db";

/** Plain-language description of a capture policy. Used on /me/collected and the public page. */
export function PolicyFacts({ policy }: { policy: Pick<Row<"capture_policies">, "screenshots_enabled" | "capture_interval_minutes" | "retention_days" | "blur_by_default" | "skip_private_windows" | "track_apps" | "track_websites" | "work_window_only" | "idle_warning_seconds" | "auto_break_seconds" | "notify_on_admin_view"> }) {
  const collected = [
    "When you clock in and out, take breaks and pause",
    "Which project your time goes to",
    `Whether you are active: no input for ${minSec(policy.idle_warning_seconds)} shows a warning, ${minSec(policy.auto_break_seconds)} starts an automatic break`,
    ...(policy.screenshots_enabled
      ? [
          `A screen capture every ${policy.capture_interval_minutes} minutes while you are working, kept for ${policy.retention_days} days, then deleted`,
          ...(policy.blur_by_default ? ["Captures are blurred for admins until they reveal one with a reason, which is logged"] : []),
        ]
      : []),
    ...(policy.track_apps ? ["Names of the applications you use and for how long"] : []),
    ...(policy.track_websites ? ["Website domains only (for example docs.google.com), never full addresses"] : []),
  ];
  const never = [
    ...NEVER_COLLECTED,
    ...(!policy.screenshots_enabled ? ["Screen captures (turned off for your company)"] : []),
    ...(!policy.track_apps ? ["Application names (turned off)"] : []),
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <h3 className="mb-3 text-sm font-medium text-fg">What is collected</h3>
        <ul className="space-y-2.5">
          {collected.map((c) => (
            <li key={c} className="flex gap-2.5 text-sm text-muted">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-3 text-sm font-medium text-fg">Never collected</h3>
        <ul className="space-y-2.5">
          {never.map((c) => (
            <li key={c} className="flex gap-2.5 text-sm text-muted">
              <X className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-faint">
          {policy.work_window_only ? "Tracking runs only between clock-in and clock-out. " : ""}
          {policy.skip_private_windows ? "Private and incognito windows are skipped. " : ""}
          {policy.notify_on_admin_view ? "You see every time an admin opens one of your captures." : ""}
        </p>
      </div>
    </div>
  );
}
