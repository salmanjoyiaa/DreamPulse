"use client";

type Segment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

export function LiveStatusDonut({
  segments,
  centerTop,
  centerBottom,
}: {
  segments: Segment[];
  centerTop: string;
  centerBottom?: string;
}) {
  const total = Math.max(
    1,
    segments.reduce((sum, s) => sum + Math.max(0, s.value), 0),
  );
  const r = 38;
  const stroke = 11;
  const c = 2 * Math.PI * r;
  let cumulative = 0;

  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const frac = s.value / total;
      const len = c * frac;
      const offset = c * (1 - cumulative);
      cumulative += frac;
      return { ...s, len, offset };
    });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative grid h-[9.5rem] w-[9.5rem] shrink-0 place-items-center">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
          {arcs.map((a) => (
            <circle
              key={a.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth={stroke}
              strokeDasharray={`${a.len} ${c - a.len}`}
              strokeDashoffset={a.offset}
              strokeLinecap="butt"
            />
          ))}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-semibold tabular tracking-tight">{centerTop}</p>
            {centerBottom ? (
              <p className="mt-0.5 text-[11px] text-[color:var(--muted)]">{centerBottom}</p>
            ) : null}
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5 text-sm">
        {segments.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5">
            <span className="flex min-w-0 items-center gap-2 text-[color:var(--muted)]">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.color }} />
              <span className="truncate">{row.label}</span>
            </span>
            <span className="shrink-0 tabular font-medium">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}