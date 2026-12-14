import { useEffect } from "react";
import { toast } from "@dreampulse/ui";
import { isTauri } from "./native";
import { flush } from "./tracker";

/** Checks for a signed update at start and every six hours; installs only when the person agrees. */
export function useUpdater() {
  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    const check = async () => {
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (!update || cancelled) return;
        toast(`DreamPulse ${update.version} is ready`, {
          description: "Restarting takes a few seconds. Your time is kept.",
          duration: Infinity,
          action: {
            label: "Restart now",
            onClick: async () => {
              await flush();
              await update.downloadAndInstall();
              const { relaunch } = await import("@tauri-apps/plugin-process");
              await relaunch();
            },
          },
        });
      } catch {
        // No network, or no signed release configured: try again later.
      }
    };
    const first = setTimeout(check, 15_000);
    const every = setInterval(check, 6 * 3_600_000);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);
}
