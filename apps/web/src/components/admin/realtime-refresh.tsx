"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Chip } from "@dreampulse/ui";
import { useNow } from "@/lib/use-now";
import { openLive } from "@/lib/supabase/live";

/**
 * Subscribes to live_status changes for the company (RLS limits rows to what the admin may see)
 * and re-renders the server page at most every few seconds. Falls back to polling.
 */
export function RealtimeRefresh({ companyId, minIntervalMs = 4000, pollMs = 60_000 }: { companyId: string; minIntervalMs?: number; pollMs?: number }) {
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "offline">("connecting");
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const now = useNow(5000);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const refresh = () => {
      const wait = Math.max(0, last.current + minIntervalMs - Date.now());
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        last.current = Date.now();
        setUpdatedAt(Date.now());
        router.refresh();
      }, wait);
    };
    const close = openLive(
      (sb) =>
        sb
          .channel(`live:${companyId}`)
          .on("postgres_changes", { event: "*", schema: "dreampulse", table: "live_status", filter: `company_id=eq.${companyId}` }, refresh)
          .on("postgres_changes", { event: "INSERT", schema: "dreampulse", table: "captures", filter: `company_id=eq.${companyId}` }, refresh)
          .subscribe((status) => setState(status === "SUBSCRIBED" ? "live" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED" ? "offline" : "connecting")),
      () => setState("offline"),
    );
    const poll = setInterval(refresh, pollMs);
    return () => {
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
      close();
    };
  }, [companyId, minIntervalMs, pollMs, router]);

  const secs = updatedAt && now ? Math.max(0, Math.round((now - updatedAt) / 1000)) : 0;
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-muted">
      <span role="status" className="inline-flex">
        <Chip tone={state === "live" ? "success" : state === "offline" ? "neutral" : "warning"}>{state === "live" ? "Live" : state === "offline" ? "Reconnecting" : "Connecting"}</Chip>
      </span>
      <span className="hidden sm:inline">updated {secs < 10 ? "just now" : `${secs} seconds ago`}</span>
    </span>
  );
}
