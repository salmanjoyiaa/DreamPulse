"use client";
import { X } from "lucide-react";
import { AlertDialog as AD, Dialog as D, DropdownMenu as DM, Popover as P, Tooltip as T } from "radix-ui";
import * as React from "react";
import { Button } from "./button";
import { cn } from "./cn";

const overlayCls = "fixed inset-0 z-50 bg-black/55 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=open]:fade-in-0";
const panelCls =
  "z-50 glass-pop text-fg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  footer,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <D.Portal>
      <D.Overlay className={overlayCls} />
      <D.Content
        className={cn(
          panelCls,
          "fixed top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-6 data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <D.Title className="text-lg font-semibold tracking-tight">{title}</D.Title>
            {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : null}
          </div>
          <D.Close asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Close">
              <X />
            </Button>
          </D.Close>
        </div>
        {children}
        {footer ? <div className="mt-6 flex justify-end gap-2">{footer}</div> : null}
      </D.Content>
    </D.Portal>
  );
}

/**
 * Centred pop-up for longer forms: the heading and the buttons stay in place while the fields
 * scroll. Put the submit button in `footer` and link it with the form's id (`form="…"`).
 */
export function FormDialogContent({
  title,
  description,
  icon,
  children,
  className,
  footer,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <D.Portal>
      <D.Overlay className={overlayCls} />
      <D.Content
        className={cn(
          panelCls,
          "fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <div className="flex shrink-0 items-start gap-4 border-b border-border px-5 py-4 sm:px-7 sm:py-5">
          {icon ? (
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/25 bg-copper text-primary [&_svg]:size-5" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <div className="min-w-0 flex-1 self-center">
            <D.Title className="display text-xl text-fg">{title}</D.Title>
            {description ? <D.Description className="mt-0.5 text-sm text-muted">{description}</D.Description> : null}
          </div>
          <D.Close asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Close">
              <X />
            </Button>
          </D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">{children}</div>
        {footer ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-white/[.02] px-5 py-4 sm:px-7">{footer}</div> : null}
      </D.Content>
    </D.Portal>
  );
}

/**
 * Confirmation dialog. With `confirmText`, the user must type it exactly before confirming
 * (used for destructive actions such as deleting demo data).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  confirmText,
  onConfirm,
  loading,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  confirmText?: string;
  onConfirm: () => void;
  loading?: boolean;
  children?: React.ReactNode;
}) {
  const [typed, setTyped] = React.useState("");
  React.useEffect(() => {
    if (!open) setTyped("");
  }, [open]);
  const blocked = confirmText !== undefined && typed !== confirmText;
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className={overlayCls} />
        <AD.Content
          className={cn(
            panelCls,
            "fixed top-1/2 left-1/2 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6",
          )}
        >
          <AD.Title className="text-lg font-semibold tracking-tight">{title}</AD.Title>
          {description ? <AD.Description className="mt-2 text-sm leading-relaxed text-muted">{description}</AD.Description> : null}
          {children ? <div className="mt-4">{children}</div> : null}
          {confirmText !== undefined ? (
            <div className="mt-4 flex flex-col gap-2">
              <label htmlFor="confirm-text" className="text-[13px] text-muted">
                Type <span className="font-mono text-fg">{confirmText}</span> to confirm
              </label>
              <input
                id="confirm-text"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="h-11 rounded-[10px] border border-border bg-surface-2 px-3.5 font-mono text-sm text-fg outline-none focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-primary/20"
              />
            </div>
          ) : null}
          <div className="mt-6 flex justify-end gap-2">
            <AD.Cancel asChild>
              <Button variant="secondary">Cancel</Button>
            </AD.Cancel>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              disabled={blocked}
              loading={loading}
              onClick={(e) => {
                e.preventDefault();
                onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export function DropdownMenuContent({ className, align = "end", ...props }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={6}
        className={cn(panelCls, "min-w-48 origin-(--radix-dropdown-menu-content-transform-origin) rounded-xl p-1.5 duration-150 data-[state=open]:zoom-in-95", className)}
        {...props}
      />
    </DM.Portal>
  );
}
export function DropdownMenuItem({
  className,
  tone,
  ...props
}: React.ComponentProps<typeof DM.Item> & { tone?: "danger" }) {
  return (
    <DM.Item
      className={cn(
        "flex h-[34px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-white/[.07] [&_svg]:size-4 [&_svg]:text-muted",
        tone === "danger" && "text-[#ff8fae] data-[highlighted]:bg-danger/12 [&_svg]:text-danger",
        className,
      )}
      {...props}
    />
  );
}
export function DropdownMenuSeparator() {
  return <DM.Separator className="-mx-1.5 my-1.5 h-px bg-border" />;
}
export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof DM.Label>) {
  return <DM.Label className={cn("px-3 py-1.5 text-xs text-faint", className)} {...props} />;
}

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export function PopoverContent({ className, align = "end", ...props }: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content align={align} sideOffset={8} className={cn(panelCls, "origin-(--radix-popover-content-transform-origin) rounded-xl p-3 duration-150 data-[state=open]:zoom-in-95", className)} {...props} />
    </P.Portal>
  );
}

export function Tooltip({ content, children, side = "top" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <T.Provider delayDuration={250}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content side={side} sideOffset={6} className="z-50 rounded-md glass-pop px-2.5 py-1.5 text-xs text-fg animate-in fade-in-0 duration-100">
            {content}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
