"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../_lib/supabase-browser";
import type { PulseRow } from "../_lib/pulse-types";
import { SkeletonBlock } from "./empty-state";
import { PulseTable } from "./pulse-table";

type PulsePayload = {
  source: string;
  updatedAt: string;
  summary: { working: number; onBreak: number; autoBreak: number; offline: number; onLeave: number };
  members: PulseRow[];
  mode: "demo" | "supabase";
};

export function LivePulseBoard({ enableRealtime = true }: { enableRealtime?: boolean }) {
  const [data, setData] = useState<PulsePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [realtime, setRealtime] = useState<"off" | "live" | "poll">("poll");

  const load = useCallback(async () => {
    const res = await fetch("/api/pulse");
    const payload = (await res.json()) as PulsePayload;
    setData(payload);
    setLoading(false);
  }, []);

  useEffect(() => {
    const prime = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(prime);
  }, [load]);

  useEffect(() => {
    const pollMs = realtime === "live" ? 30000 : 8000;
    const timer = setInterval(() => void load(), pollMs);
    return () => clearInterval(timer);
  }, [load, realtime]);

  useEffect(() => {
    if (!enableRealtime) {
      setRealtime("poll");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setRealtime("poll");
      return;
    }

    const channel = supabase
      .channel("dreampulse-member-live-status")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "dreampulse",
          table: "member_live_status",
        },
        () => {
          void load();
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtime("live");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtime("poll");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enableRealtime, load]);

  if (loading || !data) {
    return <SkeletonBlock className="h-40" />;
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[color:var(--muted)]">
        <span>
          {data.source} · {data.mode}
          {realtime === "live" ? " · realtime" : " · poll"}
        </span>
        <span>updated {new Date(data.updatedAt).toLocaleTimeString()}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
        <Badge label="Working" value={data.summary.working} />
        <Badge label="Break" value={data.summary.onBreak} />
        <Badge label="Auto-break" value={data.summary.autoBreak} />
        <Badge label="Offline" value={data.summary.offline} />
        <Badge label="On leave" value={data.summary.onLeave} />
      </div>
      <PulseTable rows={data.members} />
    </section>
  );
}

function Badge({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[color:var(--line)] bg-black/20 p-2.5">
      <p className="text-[color:var(--muted)]">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular">{value}</p>
    </div>
  );
}