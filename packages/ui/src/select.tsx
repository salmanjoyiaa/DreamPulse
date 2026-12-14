"use client";
import { Check, ChevronDown } from "lucide-react";
import { Select as S } from "radix-ui";
import * as React from "react";
import { cn } from "./cn";

export type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean };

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
}) {
  return (
    <S.Root value={value} onValueChange={onValueChange} name={name} disabled={disabled}>
      <S.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-[10px] border border-border bg-surface-2 px-3.5 text-left text-sm text-fg outline-none transition-colors hover:border-border-strong focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-primary/20 disabled:opacity-50 aria-invalid:border-danger/70 data-[placeholder]:text-faint",
          size === "md" ? "h-11" : "h-8 rounded-md px-3 text-[13px]",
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
          className="z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border-strong bg-surface p-1 shadow-card data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <S.Viewport>
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-9 cursor-pointer items-center rounded-md pr-8 pl-3 text-sm text-fg outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-surface-hover"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2.5">
                  <Check className="size-4 text-primary" aria-hidden="true" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
