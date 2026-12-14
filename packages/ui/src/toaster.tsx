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
          toast: "!bg-[#1a1512] !border !border-[#3d3733] !text-[#f8f7f6] !rounded-xl !shadow-2xl",
          description: "!text-[#9d9894]",
          success: "[&_[data-icon]]:!text-[#34d399]",
          error: "[&_[data-icon]]:!text-[#f0517a]",
        },
      }}
    />
  );
}
