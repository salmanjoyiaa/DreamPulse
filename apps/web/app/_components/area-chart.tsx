export function AreaChart({
  labels,
  solid,
  dashed,
  pulseOverlay,
  playheadAt = 0.62,
}: {
  labels: string[];
  solid: number[];
  dashed: number[];
  /** Optional hourly working-count series from live pulses */
  pulseOverlay?: number[];
  playheadAt?: number;
}) {
  const overlay =
    pulseOverlay && pulseOverlay.length === solid.length ? pulseOverlay : undefined;
  const max = Math.max(...solid, ...dashed, ...(overlay ?? []), 1);
  const toPath = (values: number[]) =>
    values
      .map((v, i) => {
        const x = (i / Math.max(values.length - 1, 1)) * 100;
        const y = 100 - (v / max) * 86 - 6;
        return `${i === 0 ? "M" : "L"}${x} ${y}`;
      })
      .join(" ");

  const solidPath = toPath(solid);
  const fillPath = `${solidPath} L100 100 L0 100 Z`;
  const dashedPath = toPath(dashed);
  const overlayPath = overlay ? toPath(overlay) : null;
  const playX = playheadAt * 100;

  return (
    <div className="relative">
      <svg viewBox="0 0 100 100" className="h-56 w-full" preserveAspectRatio="none" role="img" aria-label="Attendance coverage chart">
        <path d={fillPath} fill="rgba(255,87,34,0.18)" />
        <path d={solidPath} fill="none" stroke="var(--pulse)" strokeWidth="1.4" />
        <path d={dashedPath} fill="none" stroke="#6b7280" strokeWidth="1.2" strokeDasharray="2 2" />
        {overlayPath ? (
          <path
            d={overlayPath}
            fill="none"
            stroke="var(--green)"
            strokeWidth="1.1"
            strokeDasharray="1.5 2.5"
            opacity={0.85}
          />
        ) : null}
        <line x1={playX} y1="4" x2={playX} y2="96" stroke="#9ca3af" strokeWidth="0.5" />
        <circle cx={playX} cy={100 - (solid[Math.floor(playheadAt * (solid.length - 1))] / max) * 86 - 6} r="1.4" fill="var(--pulse)">
          <animate attributeName="r" values="1.2;1.8;1.2" dur="1.3s" repeatCount="indefinite" />
        </circle>
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-[color:var(--muted)]">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}
