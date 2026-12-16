"use client";
import { useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { cn, type SelectCreate, type SelectOption } from "@dreampulse/ui";

/** Above this many options the list gets its own search box. */
const SEARCH_FROM = 12;

/** Toggle chips for picking several items (teams, projects, members). `create` adds a "+" chip at the end. */
export function TagPicker({
  label,
  options,
  value,
  onChange,
  empty = "Nothing to pick yet",
  create,
  selectAll,
}: {
  label: string;
  options: SelectOption[];
  value: string[];
  onChange: (v: string[]) => void;
  empty?: string;
  create?: SelectCreate;
  selectAll?: boolean;
}) {
  const [q, setQ] = useState("");
  const set = new Set(value);
  const searchable = options.length >= SEARCH_FROM;
  const everyone = !!selectAll && options.length > 1;
  const term = q.trim().toLowerCase();
  const shown = searchable && term ? options.filter((o) => String(o.label).toLowerCase().includes(term)) : options;
  const all = options.length > 0 && options.every((o) => set.has(o.value));
  const createChip = create ? (
    <button type="button" onClick={create.onSelect} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-primary/45 px-3 text-[13px] font-medium text-primary transition-colors hover:bg-primary/10">
      <Plus className="size-3.5" aria-hidden="true" />
      {create.label}
    </button>
  ) : null;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-fg">
        {label} {value.length ? <span className="font-normal text-muted">· {value.length} selected</span> : null}
      </legend>
      {searchable || everyone ? (
        <div className="mb-2.5 flex items-center gap-2">
          {searchable ? (
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                placeholder={`Search ${label.toLowerCase()}`}
                aria-label={`Search ${label.toLowerCase()}`}
                className="h-8 w-full rounded-lg border border-border bg-white/[.035] pr-3 pl-8 text-[13px] text-fg outline-none placeholder:text-faint focus-visible:border-primary/70"
              />
            </div>
          ) : null}
          {everyone ? (
            <button type="button" onClick={() => onChange(all ? [] : options.map((o) => o.value))} className="h-8 shrink-0 rounded-lg border border-border px-2.5 text-[13px] text-muted transition-colors hover:border-border-strong hover:text-fg">
              {all ? "Clear all" : "Select everyone"}
            </button>
          ) : null}
        </div>
      ) : null}
      {options.length === 0 && !create ? <p className="text-xs text-muted">{empty}</p> : null}
      <div className={cn("flex flex-wrap gap-2", searchable && "max-h-44 overflow-y-auto")}>
        {shown.map((o) => {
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
        {searchable && shown.length === 0 ? <p className="py-1.5 text-xs text-muted">No match</p> : null}
        {searchable ? null : createChip}
      </div>
      {/* Long lists scroll, so the "+" sits below them where it is always in view. */}
      {searchable && createChip ? <div className="mt-2.5">{createChip}</div> : null}
    </fieldset>
  );
}
