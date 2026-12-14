"use client";
import { Check } from "lucide-react";
import { cn, type SelectOption } from "@dreampulse/ui";

/** Toggle chips for picking several items (teams, projects, members). */
export function TagPicker({ label, options, value, onChange, empty = "Nothing to pick yet" }: { label: string; options: SelectOption[]; value: string[]; onChange: (v: string[]) => void; empty?: string }) {
  const set = new Set(value);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-fg">
        {label} {value.length ? <span className="font-normal text-muted">· {value.length} selected</span> : null}
      </legend>
      {options.length === 0 ? (
        <p className="text-xs text-muted">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const on = set.has(o.value);
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
                  on ? "border-primary/40 bg-copper text-fg" : "border-border bg-surface-2 text-muted hover:text-fg",
                )}
              >
                {on ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : null}
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
