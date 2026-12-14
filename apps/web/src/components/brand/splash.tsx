/**
 * First-load brand splash: the pulse line draws itself, the mark beats once, then the overlay fades.
 * Pure CSS, so it shows before JavaScript loads, never blocks input (pointer-events: none) and is
 * skipped with prefers-reduced-motion. Client-side navigations keep the layout, so it plays once per load.
 */
export function Splash() {
  return (
    <div className="dp-splash" aria-hidden="true">
      <div className="dp-splash-inner">
        <span className="dp-splash-mark">
          <svg viewBox="0 0 24 24" width="44" height="44" fill="none">
            <path className="dp-splash-line" d="M2 13h4.2l2.1-5.2 3.4 10.4 2.6-7.4 1.6 2.2H22" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
          </svg>
        </span>
        <span className="dp-splash-word">DreamPulse</span>
      </div>
    </div>
  );
}

/** In-page loading state for route transitions: the mark with a beating pulse line. */
export function PulseLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <span className="dp-loader-mark">
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" aria-hidden="true">
          <path className="dp-loader-line" d="M2 13h4.2l2.1-5.2 3.4 10.4 2.6-7.4 1.6 2.2H22" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
        </svg>
      </span>
      <span className="text-sm text-muted">{label}…</span>
    </div>
  );
}
