import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };

export function PulseLogo({ size = 28, ...props }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden {...props}>
      <defs>
        <linearGradient id="dpPulseGradLocal" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FF6934" />
          <stop offset="1" stopColor="#FFAD52" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dpPulseGradLocal)" />
      <path
        d="M5.5 17h5l2.6-7.5 4.2 14 2.8-8.5 1.2 2H26.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
