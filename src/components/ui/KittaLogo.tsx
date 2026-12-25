import React from 'react';

interface KittaLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Architectural cadastral mark for KittaVerified (Light Mode).
 * A balanced surveyed parcel (kitta) clipped cleanly with an internal "K"
 * subdivision and a single emerald verification benchmark node.
 */
export function KittaLogoMark({ size = 24, className = '' }: KittaLogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle emerald parcel tint for crisp figure-ground on light surfaces */}
      <path
        d="M5 6.5L18.5 3.5L27 10.5V25.5L13.5 28.5L5 21.5V6.5Z"
        fill="#059669"
        fillOpacity="0.1"
      />

      {/* Crisp surveyed outer parcel boundary */}
      <path
        d="M5 6.5L18.5 3.5L27 10.5V25.5L13.5 28.5L5 21.5V6.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Internal kitta plot lines forming a clean, snapped "K" */}
      <path
        d="M11.5 5.1V26.9"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="butt"
      />
      <path
        d="M11.5 16.5L26.2 10.8"
        stroke="#059669"
        strokeWidth="2"
        strokeLinecap="butt"
      />
      <path
        d="M15.8 14.8L26.2 25.1"
        stroke="#059669"
        strokeWidth="2"
        strokeLinecap="butt"
      />

      {/* Single emerald survey benchmark node (verification anchor) */}
      <circle cx="11.5" cy="16.5" r="2.2" fill="#059669" />
    </svg>
  );
}

interface KittaLogoProps {
  size?: number;
  textClassName?: string;
  markClassName?: string;
}

export default function KittaLogo({
  size = 24,
  textClassName = 'text-[13px] sm:text-[14px] uppercase tracking-[0.14em] whitespace-nowrap leading-none',
  markClassName = 'text-slate-900 shrink-0',
}: KittaLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <KittaLogoMark size={size} className={markClassName} />
      <span className={textClassName}>
        <span className="font-bold text-slate-900">Kitta</span>
        <span className="font-medium text-emerald-600">Verified</span>
      </span>
    </span>
  );
}