import React from 'react';

interface KittaLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Custom architectural cadastral mark for KittaVerified.
 * Depicts a surveyed land parcel (kitta) polygon with corner benchmark ticks,
 * a subtle diagonal split evoking the letter "K", and a single emerald apex node.
 */
export function KittaLogoMark({ size = 22, className = '' }: KittaLogoMarkProps) {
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
      {/* Surveyed parcel outer boundary */}
      <path
        d="M5 7.5L19.5 4L27 11.5L24.5 26L8.5 28L5 7.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="miter"
      />
      {/* Internal kitta plot subdivision forming an abstract "K" */}
      <path
        d="M12 6V27.4M12 16.5L24.8 9.2M12 16.5L24.6 25.5"
        stroke="#6ee7b7"
        strokeWidth="1.75"
        strokeLinecap="square"
      />
      {/* Survey benchmark corner node (top-left apex) */}
      <rect x="10.2" y="14.7" width="3.6" height="3.6" fill="#34d399" />
      <rect x="17.8" y="2.3" width="3.4" height="3.4" fill="#6ee7b7" />
    </svg>
  );
}

interface KittaLogoProps {
  size?: number;
  textClassName?: string;
  markClassName?: string;
}

export default function KittaLogo({
  size = 20,
  textClassName = 'text-[11px] sm:text-[13px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-white whitespace-nowrap',
  markClassName = 'text-white/95 shrink-0',
}: KittaLogoProps) {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 shrink-0">
      <KittaLogoMark size={size} className={markClassName} />
      <span className={textClassName}>KittaVerified</span>
    </span>
  );
}
