"use client";
import { Check, ChevronDown, Plus } from "lucide-react";
import { Select as S } from "radix-ui";
import * as React from "react";
import { cn } from "./cn";

export type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean };

/** Adds a "+ …" entry at the end of the list, for creating an item without leaving the form. */
export type SelectCreate = { label: string; onSelect: () => void };
const CREATE = "__create__";

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Choose…",
  id,
  name,
  className,
  disabled,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  size = "md",
  create,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  name?: string;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  size?: "sm" | "md";
  create?: SelectCreate;
}) {
  const change = (next: string) => {
    if (next !== CREATE) return onValueChange?.(next);
    // Let the list close and hand focus back before a dialog opens.
    if (create) setTimeout(create.onSelect, 0);
  };
  return (
    <S.Root value={value} onValueChange={change} name={name} disabled={disabled}>
      <S.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-[10px] border border-border-strong bg-white/[.035] px-3.5 text-left text-sm text-fg outline-none transition-colors hover:border-white/22 focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-primary/20 disabled:opacity-50 aria-invalid:border-danger/70 data-[placeholder]:text-faint",
          size === "md" ? "h-10" : "h-8 rounded-lg px-3 text-[13px]",
          className,
        )}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon>
          <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl glass-pop p-1 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <S.Viewport>
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-9 cursor-pointer items-center rounded-lg pr-8 pl-3 text-sm text-fg outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-white/[.07]"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2.5">
                  <Check className="size-4 text-primary" aria-hidden="true" />
                </S.ItemIndicator>
              </S.Item>
            ))}
            {create ? (
              <div className="sticky bottom-0 -mx-1 -mb-1 mt-1 border-t border-border bg-[#1a1a1e] p-1">
                <S.Item
                  value={CREATE}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-primary outline-none select-none data-[highlighted]:bg-primary/12"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <S.ItemText>{create.label}</S.ItemText>
                </S.Item>
              </div>
            ) : null}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
