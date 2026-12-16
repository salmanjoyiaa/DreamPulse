"use client";
import { useRef } from "react";
import { cn } from "@dreampulse/ui";

/**
 * A surface with a soft glow that follows the pointer. The position is written to two CSS
 * variables once per animation frame; the glow itself is pure CSS (.dp-spot in globals.css).
 */
export function Spotlight({ as: Tag = "div", className, children }: { as?: "div" | "li"; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement | null>(null);
  const frame = useRef(0);
  return (
    <Tag
      ref={(el: HTMLElement | null) => {
        ref.current = el;
      }}
      className={cn("dp-spot", className)}
      onPointerMove={(e: React.PointerEvent<HTMLElement>) => {
        const el = ref.current;
        if (!el || e.pointerType !== "mouse") return;
        const { clientX, clientY } = e;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${clientX - r.left}px`);
          el.style.setProperty("--my", `${clientY - r.top}px`);
        });
      }}
    >
      {children}
    </Tag>
  );
}
