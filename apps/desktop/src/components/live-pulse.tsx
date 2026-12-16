import { useId } from "react";
import { beatPath, cn } from "@dreampulse/ui";
import type { Status } from "../lib/tracker";

const W = 600;

/**
 * The heartbeat line from the homepage, alive: while working it sweeps like a monitor; on a break
 * it goes flat amber, paused is a dotted violet line, and clocked out is a quiet grey line.
 */
export function LivePulse({ status, height = 64, className }: { status: Status; height?: number; className?: string }) {
  const id = `lp${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const y = 40;
  const working = status === "working";
  const tone = working ? null : status === "on_break" || status === "auto_break" ? "#FAAC36" : status === "paused" ? "#A78BFA" : "#3f3f46";
  // Two identical tiles side by side; sliding one tile width loops seamlessly.
  const tile = beatPath(0, W, y, 30, 92, 5);
  return (
    <div className={cn("relative w-full overflow-hidden", className)} style={{ height }} aria-hidden="true">
      <svg viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={`${id}-fade`} x1="0" x2="1">
            <stop offset="0" stopColor="#FA6436" stopOpacity="0" />
            <stop offset=".18" stopColor="#FA6436" stopOpacity="1" />
            <stop offset=".85" stopColor="#FAAC36" stopOpacity="1" />
            <stop offset="1" stopColor="#FAAC36" stopOpacity=".2" />
          </linearGradient>
          <linearGradient id={`${id}-mask`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".12" stopColor="#fff" stopOpacity="1" />
            <stop offset=".9" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height="80">
            <rect x="0" y="0" width={W} height="80" fill={`url(#${id}-mask)`} />
          </mask>
        </defs>
        <g mask={`url(#${id}-m)`}>
          {working ? (
            <g className="dp-sweep">
              {[0, W].map((dx) => (
                <g key={dx} transform={`translate(${dx} 0)`}>
                  <path d={tile} fill="none" stroke={`url(#${id}-fade)`} strokeWidth="8" strokeOpacity=".14" strokeLinejoin="round" />
                  <path d={tile} fill="none" stroke={`url(#${id}-fade)`} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              ))}
            </g>
          ) : (
            <line x1="0" x2={W} y1={y} y2={y} stroke={tone!} strokeWidth="2.2" strokeLinecap="round" strokeDasharray={status === "paused" ? "2 8" : status === "clocked_out" ? "1 7" : undefined} />
          )}
        </g>
      </svg>
      <span className="absolute top-1/2 right-[9%] -translate-y-1/2">
        <span className={cn("block size-2.5 rounded-full", working ? "dp-pulse-now bg-primary shadow-[0_0_14px_rgba(250,100,54,.9)]" : "opacity-80")} style={working ? undefined : { background: tone ?? undefined }} />
        {working ? <span className="dp-ring absolute inset-0 rounded-full border-2 border-primary/50" /> : null}
      </span>
    </div>
  );
}
