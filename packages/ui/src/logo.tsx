import { cn } from "./cn";

export function PulseMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#ff8c4a] to-[#f2512a] shadow-[0_6px_20px_-6px_rgba(250,100,54,.7)]", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none">
        <path d="M2 13h4.2l2.1-5.2 3.4 10.4 2.6-7.4 1.6 2.2H22" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function Logo({ subline, size = 40, className }: { subline?: string; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <PulseMark size={size} />
      <span className="flex flex-col leading-tight">
        <span className="text-[17px] font-semibold tracking-tight text-fg">DreamPulse</span>
        {subline ? <span className="text-xs text-muted">{subline}</span> : null}
      </span>
    </span>
  );
}
