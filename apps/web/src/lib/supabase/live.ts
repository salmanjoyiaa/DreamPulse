"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { DreamPulseClient } from "@dreampulse/db";
import { browserClient } from "./browser";

/**
 * Opens a live channel once the session is attached. Subscribing straight away can send the join
 * before the token is loaded; the server then treats it as anonymous and refuses the changes.
 * Returns the clean-up function for an effect.
 */
export function openLive(open: (sb: DreamPulseClient) => RealtimeChannel, onError?: () => void): () => void {
  const sb = browserClient();
  let channel: RealtimeChannel | null = null;
  let closed = false;
  sb.auth
    .getSession()
    .then(({ data }) => sb.realtime.setAuth(data.session?.access_token ?? null))
    .then(() => {
      if (!closed) channel = open(sb);
    })
    .catch(() => onError?.());
  return () => {
    closed = true;
    if (channel) void sb.removeChannel(channel);
  };
}
