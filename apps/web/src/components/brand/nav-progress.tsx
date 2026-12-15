"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Thin progress bar at the top of the window while the next page loads. Starts on an internal link
 * click (or back/forward), trickles towards 90 %, and completes when the URL actually changes.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<{ value: number; visible: boolean }>({ value: 0, visible: false });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const done = useRef<ReturnType<typeof setTimeout> | null>(null);
  const url = `${pathname}?${search.toString()}`;
  const last = useRef(url);

  useEffect(() => {
    const begin = () => {
      if (done.current) clearTimeout(done.current);
      if (timer.current) clearInterval(timer.current);
      setState({ value: 8, visible: true });
      timer.current = setInterval(() => setState((s) => ({ ...s, value: s.value + (90 - s.value) * 0.08 })), 180);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const next = new URL(a.href, location.href);
      if (next.origin !== location.origin || next.pathname.startsWith("/api/")) return;
      if (next.pathname === location.pathname && next.search === location.search) return;
      begin();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", begin);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", begin);
    };
  }, []);

  // URL changed: finish the bar.
  useEffect(() => {
    if (last.current === url) return;
    last.current = url;
    if (timer.current) clearInterval(timer.current);
    setState((s) => ({ value: 100, visible: s.visible }));
    done.current = setTimeout(() => setState({ value: 0, visible: false }), 260);
  }, [url]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-[2.5px]">
      <div
        className="h-full origin-left bg-[linear-gradient(90deg,#FA6436,#FAAC36_60%,#ffd28a)] shadow-[0_0_12px_rgba(250,100,54,.7)] transition-[transform,opacity] duration-200 ease-out"
        style={{ transform: `scaleX(${state.value / 100})`, opacity: state.visible ? 1 : 0 }}
      />
    </div>
  );
}
