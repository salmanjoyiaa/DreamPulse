import { EyeOff } from "lucide-react";
import { SKIP_REASON_LABEL } from "@dreampulse/config";
import { cn } from "@dreampulse/ui";

/** A capture tile. Skipped captures show the reason instead of an image. */
export function CaptureThumb({ url, skipped, alt, blurred = false, className }: { url: string | null; skipped: string | null; alt: string; blurred?: boolean; className?: string }) {
  if (skipped || !url) {
    const label = skipped ? (SKIP_REASON_LABEL as Record<string, string>)[skipped] ?? "Skipped" : "Expired";
    return (
      <div className={cn("flex aspect-[16/10] flex-col items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-border-strong bg-surface-2 text-center", className)}>
        <EyeOff className="size-4 text-faint" aria-hidden="true" />
        <span className="px-2 text-[11px] text-muted">{label}</span>
      </div>
    );
  }
  return (
    <div className={cn("relative aspect-[16/10] overflow-hidden rounded-[10px] border border-border bg-surface-2", className)}>
      {/* Signed, short-lived URLs: next/image caching would outlive them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} loading="lazy" className={cn("size-full object-cover transition", blurred && "scale-105 blur-md")} />
    </div>
  );
}
