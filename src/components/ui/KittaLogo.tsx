import React from 'react';

interface KittaLogoMarkProps {
  size?: number;
  className?: string;
  accentColor?: string;
}

/**
 * Architectural cadastral mark for KittaVerified.
 * Uses currentColor for primary ink so it adapts cleanly to the host surface.
 */
export function KittaLogoMark({
  size = 24,
  className = 'text-slate-100',
  accentColor = '#34d399',
}: KittaLogoMarkProps) {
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
      <path
        d="M5 6.5L18.5 3.5L27 10.5V25.5L13.5 28.5L5 21.5V6.5Z"
        fill={accentColor}
        fillOpacity="0.12"
      />

      <path
        d="M5 6.5L18.5 3.5L27 10.5V25.5L13.5 28.5L5 21.5V6.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      <path
        d="M11.5 5.1V26.9"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="butt"
      />
      <path
        d="M11.5 16.5L26.2 10.8"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="butt"
      />
      <path
        d="M15.8 14.8L26.2 25.1"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="butt"
      />

      <circle cx="11.5" cy="16.5" r="2.2" fill={accentColor} />
    </svg>
  );
}

interface KittaLogoProps {
  size?: number;
  textClassName?: string;
  markClassName?: string;
  kittaClassName?: string;
  accentClassName?: string;
  accentColor?: string;
}

export default function KittaLogo({
  size = 24,
  textClassName = 'text-[13px] sm:text-[14px] uppercase tracking-[0.14em] whitespace-nowrap leading-none',
  markClassName = 'text-slate-100 shrink-0',
  kittaClassName = 'font-bold text-slate-100',
  accentClassName = 'font-medium text-emerald-400',
  accentColor = '#34d399',
}: KittaLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <KittaLogoMark
        size={size}
        className={markClassName}
        accentColor={accentColor}
      />
      <span className={textClassName}>
        <span className={kittaClassName}>Kitta</span>
        <span className={accentClassName}>Verified</span>
      </span>
    </span>
  );
}