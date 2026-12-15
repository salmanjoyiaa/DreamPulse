import { beatPath } from "@dreampulse/ui";

/** Decorative full-width pulse (marketing hero and auth panel). Static path, animated by CSS. */
export function HeroPulse({ className }: { className?: string }) {
  const w = 1200;
  const h = 120;
  const y = h / 2;
  const segments = [
    { from: 0, to: 300, kind: "beat" as const },
    { from: 300, to: 380, kind: "flat" as const },
    { from: 380, to: 760, kind: "beat" as const },
    { from: 760, to: 830, kind: "dots" as const },
    { from: 830, to: 1080, kind: "beat" as const },
    { from: 1080, to: 1200, kind: "future" as const },
  ];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hp-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#FA6436" stopOpacity="0" />
          <stop offset=".12" stopColor="#FA6436" stopOpacity="1" />
          <stop offset=".88" stopColor="#FAAC36" stopOpacity="1" />
          <stop offset="1" stopColor="#FAAC36" stopOpacity="0" />
        </linearGradient>
        <filter id="hp-glow" x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {segments.map((s, i) =>
        s.kind === "beat" ? (
          <path key={i} d={beatPath(s.from, s.to, y, 44, 64, i + 3)} fill="none" stroke="url(#hp-fade)" strokeWidth="2" filter="url(#hp-glow)" className="dp-pulse-beat" />
        ) : s.kind === "flat" ? (
          <line key={i} x1={s.from} x2={s.to} y1={y} y2={y} stroke="#FAAC36" strokeWidth="2" />
        ) : (
          <line key={i} x1={s.from} x2={s.to} y1={y} y2={y} stroke={s.kind === "dots" ? "#A78BFA" : "#3f3f46"} strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
        ),
      )}
      <circle cx="1080" cy={y} r="6" fill="#FA6436" className="dp-pulse-now" />
      <circle cx="1080" cy={y} r="12" fill="none" stroke="#FA6436" strokeOpacity=".35" strokeWidth="2" />
    </svg>
  );
}
