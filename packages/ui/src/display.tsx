import { initials as toInitials } from "@dreampulse/core";
import * as React from "react";
import { cn } from "./cn";

// ---------------------------------------------------------------- Avatar
const AVATAR_TINTS = [
  "bg-[#3a2219] text-[#ffb396]",
  "bg-[#37290f] text-[#f8ca7c]",
  "bg-[#381a26] text-[#ffa3bd]",
  "bg-[#271f40] text-[#c9b8ff]",
  "bg-[#12301f] text-[#86e3b4]",
  "bg-[#152a3d] text-[#9accf5]",
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export type Presence = "online" | "break" | "away" | "offline" | null;
const PRESENCE: Record<Exclude<Presence, null>, string> = {
  online: "bg-success",
  break: "bg-accent",
  away: "bg-violet",
  offline: "bg-[#62626c]",
};

export function Avatar({
  name,
  size = 36,
  presence = null,
  className,
  src,
}: {
  name: string;
  size?: number;
  presence?: Presence;
  className?: string;
  /** Profile photo (signed URL). Falls back to initials. */
  src?: string | null;
}) {
  const g = AVATAR_TINTS[hash(name) % AVATAR_TINTS.length];
  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span
        className={cn(
          "flex size-full items-center justify-center rounded-full font-medium tracking-tight ring-1 ring-white/10 ring-inset",
          g,
        )}
        style={{ fontSize: Math.max(10, Math.round(size * 0.34)) }}
      >
        {toInitials(name)}
      </span>
      {src ? (
        // Plain img: signed, short-lived URLs that next/image would cache.
        <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="absolute inset-0 size-full rounded-full object-cover ring-1 ring-white/10" />
      ) : null}
      {presence === "online" ? (
        <span
          className="absolute right-0 bottom-0 animate-ping rounded-full bg-success/70 motion-reduce:hidden"
          style={{ width: Math.max(8, size * 0.26), height: Math.max(8, size * 0.26), animationDuration: "2.2s" }}
        />
      ) : null}
      {presence ? (
        <span
          className={cn(
            "absolute right-0 bottom-0 rounded-full ring-2 ring-[#121214]",
            PRESENCE[presence],
          )}
          style={{ width: Math.max(8, size * 0.26), height: Math.max(8, size * 0.26) }}
        />
      ) : null}
    </span>
  );
}

export function AvatarStack({ names, max = 5, size = 30 }: { names: string[]; max?: number; size?: number }) {
  const shown = names.slice(0, max);
  return (
    <div className="flex items-center" aria-label={names.join(", ")}>
      {shown.map((n, i) => (
        <Avatar key={`${n}-${i}`} name={n} size={size} className={cn(i > 0 && "-ml-1.5", "rounded-full ring-2 ring-[#151518]")} />
      ))}
      {names.length > max ? (
        <span className="z-0 -ml-1.5 flex items-center justify-center rounded-full bg-surface-hover text-xs text-muted ring-2 ring-[#151518]" style={{ width: size, height: size }}>
          +{names.length - max}
        </span>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Status chip
export type ChipTone = "success" | "warning" | "violet" | "danger" | "neutral" | "primary";
const CHIP: Record<ChipTone, string> = {
  success: "border-success/25 bg-success/10 text-success",
  warning: "border-accent/30 bg-accent/10 text-accent",
  violet: "border-violet/30 bg-violet/12 text-violet",
  danger: "border-danger/30 bg-danger/10 text-[#ff8fae]",
  neutral: "border-border-strong bg-white/[.04] text-muted",
  primary: "border-primary/35 bg-primary/10 text-[#ff8a5c]",
};
const DOT: Record<ChipTone, string> = {
  success: "bg-success",
  warning: "bg-accent",
  violet: "bg-violet",
  danger: "bg-danger",
  neutral: "bg-[#8b8b94]",
  primary: "bg-primary",
};

export function Chip({
  tone = "neutral",
  dot = true,
  className,
  children,
}: {
  tone?: ChipTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap",
        CHIP[tone],
        className,
      )}
    >
      {dot ? <span className={cn("size-1.5 rounded-full", DOT[tone])} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

/** Maps product states to chip tones in one place so every page agrees. */
export const STATUS_TONE: Record<string, ChipTone> = {
  working: "success",
  active: "success",
  healthy: "success",
  approved: "success",
  current: "success",
  ok: "success",
  complete: "success",
  in_progress: "success",
  invited: "violet",
  deactivated: "neutral",
  expired: "neutral",
  loaded: "success",
  deleted: "neutral",
  loading: "warning",
  deleting: "warning",
  degraded: "warning",
  down: "danger",
  running: "warning",
  on_break: "warning",
  pending: "warning",
  pending_approval: "warning",
  stale: "warning",
  at_risk: "warning",
  retrying: "warning",
  flagged: "warning",
  draft: "neutral",
  idle: "violet",
  auto_break: "violet",
  on_leave: "violet",
  leave: "violet",
  enrolling: "violet",
  over_budget: "danger",
  declined: "danger",
  rejected: "danger",
  suspended: "danger",
  revoked: "danger",
  failed: "danger",
  missing_clock_out: "danger",
  onboarding: "primary",
  enterprise: "primary",
  not_started: "neutral",
  offline: "neutral",
  absent: "neutral",
  cancelled: "neutral",
  retired: "neutral",
  archived: "neutral",
  paused: "neutral",
  off: "neutral",
};

// ---------------------------------------------------------------- Count badge and kbd
export function Count({ value, tone = "neutral" }: { value: number; tone?: "neutral" | "primary" }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-medium tabular",
        tone === "primary" ? "bg-primary/15 text-[#ff8a5c]" : "bg-white/[.06] text-muted",
      )}
    >
      {value}
    </span>
  );
}

export function Kbd({ children, onPrimary }: { children: React.ReactNode; onPrimary?: boolean }) {
  return (
    <kbd className={cn("inline-flex h-5 items-center rounded border px-1.5 font-mono text-[11px]", onPrimary ? "border-white/40 bg-white/15 text-white" : "border-border-strong bg-white/[.04] text-muted")}>
      {children}
    </kbd>
  );
}

// ---------------------------------------------------------------- Panel
export function Panel({
  title,
  subtitle,
  action,
  className,
  bodyClassName,
  children,
  as: As = "section",
  id,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
  as?: "section" | "div" | "article";
  id?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <As className={cn("card relative overflow-hidden p-5", className)} aria-labelledby={headingId} id={id}>
      {title || action ? (
        <header className="mb-4 flex min-h-8 items-center justify-between gap-x-4 gap-y-3 max-sm:flex-wrap">
          <div className="min-w-0">
            {title ? (
              <h2 id={headingId} className="text-[14.5px] font-semibold tracking-[-0.01em] text-fg">
                {title}
              </h2>
            ) : null}
            {subtitle ? <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p> : null}
          </div>
          {action ? <div className="flex max-w-full min-w-0 items-center gap-2 sm:shrink-0 [&>a[data-slot=button]:last-child:hover]:text-fg">{action}</div> : null}
        </header>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </As>
  );
}

// ---------------------------------------------------------------- Progress
export function Progress({
  value,
  max = 100,
  tone = "gradient",
  className,
  label,
  height = 6,
}: {
  value: number;
  max?: number;
  tone?: "gradient" | "danger" | "neutral" | "amber" | "violet";
  className?: string;
  label?: string;
  height?: number;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const fill = {
    gradient: "bg-[image:var(--dp-gradient)]",
    danger: "bg-danger",
    neutral: "bg-[#55555e]",
    amber: "bg-accent",
    violet: "bg-violet",
  }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className={cn("w-full overflow-hidden rounded-full bg-track", className)}
      style={{ height }}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Segmented bar used for department coverage: one block per member. */
export function SegmentBar({ filled, total, label }: { filled: number; total: number; label?: string }) {
  return (
    <div className="flex h-2 gap-1" role="img" aria-label={label ?? `${filled} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={cn("h-full flex-1 rounded-sm", i < filled ? "bg-[#e8622f]" : "bg-track")} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Ring
export function Ring({
  value,
  size = 160,
  stroke = 14,
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const id = React.useId();
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${pct}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FAAC36" />
            <stop offset="100%" stopColor="#FA6436" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#27272c" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${id}-g)`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Skeleton and empty state
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("dp-shimmer rounded-md", className)} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-12 text-center", className)}>
      {icon ? (
        <div className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-b from-white/[.09] to-white/[.02] text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] [&_svg]:size-5">
          {icon}
        </div>
      ) : null}
      <div>
        <p className="text-sm font-medium text-fg">{title}</p>
        {description ? <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function IconTile({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 items-center justify-center rounded-lg border border-white/8 bg-white/[.05] text-muted [&_svg]:size-4",
        className,
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
