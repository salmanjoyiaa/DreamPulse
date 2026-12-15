"use client";
import { Toaster as Sonner } from "sonner";

export { toast } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "!bg-[#1a1a1ef2] !backdrop-blur-xl !border !border-white/15 !text-[#f8f7f6] !rounded-xl !shadow-2xl",
          description: "!text-[#a1a1aa]",
          success: "[&_[data-icon]]:!text-[#34d399]",
          error: "[&_[data-icon]]:!text-[#f0517a]",
        },
      }}
    />
  );
}
