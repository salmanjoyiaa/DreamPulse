export function PulseTrace() {
  return (
    <svg viewBox="0 0 900 120" className="h-24 w-full" role="img" aria-label="Live pulse trace">
      <path
        d="M0 70h130l20-10 18 10h48l24-50 26 92 20-64h58l18-8 20 8h90l26-16 18 16h384"
        fill="none"
        stroke="var(--pulse)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="690" cy="70" r="4.5" fill="var(--pulse)">
        <animate attributeName="r" values="4;6;4" dur="1.2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}
