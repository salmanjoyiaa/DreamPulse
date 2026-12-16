"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@dreampulse/ui";

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted">{label}</p>
      <div className="flex items-center gap-2 rounded-[10px] border border-border bg-surface-2 px-3.5 py-2.5">
        <code className="flex-1 font-mono text-sm break-all text-fg">{value}</code>
        <Button
          type="button"
          size="xs"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          aria-label={`Copy ${label.toLowerCase()}`}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
