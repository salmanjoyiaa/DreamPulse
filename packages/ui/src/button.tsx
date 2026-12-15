import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium tracking-[-0.005em] transition-[background,border-color,box-shadow,color,transform,filter] duration-150 select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-bg active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-[image:var(--dp-gradient-button)] text-white shadow-glow hover:brightness-110 border border-[#ff8a5c]/30",
        secondary: "border border-border-strong bg-white/[.045] text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] hover:border-white/22 hover:bg-white/[.085]",
        ghost: "text-muted hover:bg-white/[.06] hover:text-fg",
        outline: "border border-border bg-transparent text-fg hover:bg-white/[.06]",
        danger: "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 hover:border-danger/50",
        success: "border border-success/30 bg-success/10 text-success hover:bg-success/15",
        white: "rounded-full bg-white text-[#09090b] hover:bg-white/90",
        whiteOutline: "rounded-full border border-[#3f3f46] bg-transparent text-white hover:bg-white/5",
        link: "h-auto px-0 text-fg underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-7 rounded-md px-2.5 text-xs",
        sm: "h-8 rounded-lg px-3 text-[13px]",
        md: "h-9 rounded-[10px] px-3.5 text-[13.5px]",
        lg: "h-12 rounded-[12px] px-6 text-[15px]",
        icon: "size-9 rounded-[10px]",
        "icon-sm": "size-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: ButtonProps) {
  // Slot needs exactly one child: no spinner (and no `null` sibling) when rendering as a link.
  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("size-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
