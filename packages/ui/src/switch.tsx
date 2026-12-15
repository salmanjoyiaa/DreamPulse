"use client";
import { Switch as S } from "radix-ui";
import * as React from "react";
import { cn } from "./cn";

export function Switch({ className, ...props }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-[#3a3a41] p-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-[#e8582c]",
        className,
      )}
      {...props}
    >
      <S.Thumb className="pointer-events-none block size-5 rounded-full bg-[#8b8b94] shadow transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-white" />
    </S.Root>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type="checkbox"
      className={cn(
        "size-4 cursor-pointer appearance-none rounded border border-border-strong bg-surface-2 checked:border-primary checked:bg-primary focus-visible:ring-2 focus-visible:ring-primary/60",
        "bg-center bg-no-repeat checked:bg-[url(\"data:image/svg+xml,%3Csvg viewBox='0 0 16 16' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 8.5l2.5 2.5L12 5.5' stroke='white' stroke-width='2' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...props}
    />
  );
}
