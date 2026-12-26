'use client';

import React from 'react';

export type GuideSlug =
  | 'scope'
  | 'privacy'
  | 'listing-rules'
  | 'review-policy'
  | 'guidelines'
  | 'malpot';

interface ArtProps {
  slug: GuideSlug;
  accent: string;
}

/**
 * Handcrafted bespoke 2D editorial SVG plates for each /guide/[slug] chapter.
 * Crisp architectural linework inspired by Nepal Napi survey maps & Malpot ledgers.
 */
export default function GuidePlateArt({ slug, accent }: ArtProps) {
  const strokeMain = accent;
  const inkDim = 'rgba(244, 239, 228, 0.24)';
  const inkMid = 'rgba(244, 239, 228, 0.55)';

  if (slug === 'scope') {
    return (
      <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
        <defs>
          <pattern id="grid-scope" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" stroke={inkDim} strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="420" height="260" fill="url(#grid-scope)" />
        {/* Topographic contour loops */}
        <path d="M40 190 C90 120, 175 110, 230 148 C285 186, 340 140, 390 88" stroke={inkDim} strokeWidth="1.2" />
        <path d="M30 215 C95 135, 185 125, 240 165 C295 205, 350 155, 400 105" stroke={inkDim} strokeWidth="1" />
        {/* Himalayan silhouette linework */}
        <path d="M20 125 L82 68 L118 98 L168 42 L222 96 L264 56 L326 112 L364 82 L404 125" stroke={inkMid} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M168 42 L182 78 L154 78 Z" fill={strokeMain} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1.2" />
        {/* Surveyed parcel polygon */}
        <polygon points="145,152 248,136 286,184 224,218 136,198" fill={strokeMain} fillOpacity="0.12" stroke={strokeMain} strokeWidth="2" />
        {[
          [145, 152],
          [248, 136],
          [286, 184],
          [224, 218],
          [136, 198],
        ].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="4.5" fill="#0b2316" stroke={strokeMain} strokeWidth="2" />
            <text x={cx + 8} y={cy - 6} fill={inkMid} fontSize="9" fontFamily="monospace">
              P{i + 1}
            </text>
          </g>
        ))}
        {/* Compass rose */}
        <g transform="translate(362 56)">
          <circle r="22" stroke={inkDim} strokeWidth="1" />
          <path d="M0 -18 L4 0 L0 18 L-4 0 Z" fill={strokeMain} fillOpacity="0.85" />
          <path d="M-18 0 L0 -3 L18 0 L0 3 Z" fill={inkMid} />
          <text x="-3" y="-26" fill={strokeMain} fontSize="9" fontFamily="monospace">N</text>
        </g>
      </svg>
    );
  }

  if (slug === 'privacy') {
    return (
      <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
        <circle cx="210" cy="130" r="96" stroke={inkDim} strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="210" cy="130" r="70" stroke={strokeMain} strokeWidth="1.2" strokeOpacity="0.45" />
        {/* Layered private Lalpurja dossier */}
        <rect x="148" y="66" width="124" height="148" rx="6" fill="#0e2a1c" stroke={inkDim} strokeWidth="1.5" transform="rotate(-6 210 140)" />
        <rect x="148" y="62" width="124" height="148" rx="6" fill="#0b2116" stroke={strokeMain} strokeWidth="1.8" />
        <line x1="168" y1="90" x2="238" y2="90" stroke={inkMid} strokeWidth="1.5" />
        <line x1="168" y1="106" x2="252" y2="106" stroke={inkDim} strokeWidth="1.5" />
        <line x1="168" y1="120" x2="228" y2="120" stroke={inkDim} strokeWidth="1.5" />
        {/* Shield & lock seal */}
        <path
          d="M210 134 L234 143 V164 C234 179 224 190 210 196 C196 190 186 179 186 164 V143 Z"
          fill={strokeMain}
          fillOpacity="0.2"
          stroke={strokeMain}
          strokeWidth="2"
        />
        <rect x="202" y="160" width="16" height="13" rx="2" fill={strokeMain} />
        <path d="M205 160 V155 A5 5 0 0 1 215 155 V160" stroke={strokeMain} strokeWidth="2" />
        {/* Orbiting privacy hash markers */}
        <text x="48" y="84" fill={inkDim} fontSize="9" fontFamily="monospace">SHA-256</text>
        <text x="314" y="182" fill={inkDim} fontSize="9" fontFamily="monospace">NO-PUBLIC-URL</text>
        <text x="42" y="196" fill={inkDim} fontSize="9" fontFamily="monospace">PRIVATE-BUCKET</text>
        <text x="312" y="76" fill={inkDim} fontSize="9" fontFamily="monospace">NO-STORE</text>
      </svg>
    );
  }

  if (slug === 'listing-rules') {
    return (
      <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
        <defs>
          <pattern id="grid-rules" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" stroke={inkDim} strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="420" height="260" fill="url(#grid-rules)" />
        {/* Valid non-overlapping parcel */}
        <polygon points="56,74 176,58 196,154 78,186" fill={strokeMain} fillOpacity="0.14" stroke={strokeMain} strokeWidth="2" />
        <text x="92" y="122" fill={strokeMain} fontSize="11" fontFamily="monospace" fontWeight="700">KITTA 412</text>
        <text x="92" y="138" fill={inkMid} fontSize="9" fontFamily="monospace">VERIFIED</text>
        {/* Adjacent parcel cleanly separated */}
        <polygon points="214,68 352,82 342,190 226,174" fill="rgba(255,255,255,0.03)" stroke={inkMid} strokeWidth="1.5" strokeDasharray="5 4" />
        <text x="252" y="130" fill={inkMid} fontSize="10" fontFamily="monospace">ADJACENT</text>
        {/* Rejected overlap warning */}
        <path d="M180 120 L224 128" stroke="#f87171" strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="204" cy="124" r="9" fill="#2a0f0f" stroke="#f87171" strokeWidth="1.6" />
        <path d="M200 120 L208 128 M208 120 L200 128" stroke="#f87171" strokeWidth="1.6" />
        {/* Area unit ruler */}
        <line x1="56" y1="222" x2="352" y2="222" stroke={inkMid} strokeWidth="1.2" />
        {[56, 130, 204, 278, 352].map((x) => (
          <line key={x} x1={x} y1="216" x2={x} y2="228" stroke={strokeMain} strokeWidth="1.2" />
        ))}
        <text x="150" y="242" fill={inkMid} fontSize="9" fontFamily="monospace">ROPANI · AANA · BIGHA · SQ.M</text>
      </svg>
    );
  }

  if (slug === 'review-policy') {
    return (
      <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
        {/* 4-stage horizontal verification track */}
        <line x1="60" y1="128" x2="360" y2="128" stroke={inkDim} strokeWidth="2" />
        <line x1="60" y1="128" x2="290" y2="128" stroke={strokeMain} strokeWidth="2.4" />
        {[
          { x: 68, n: '01', lbl: 'SUBMIT' },
          { x: 162, n: '02', lbl: 'HASH' },
          { x: 258, n: '03', lbl: 'MAP' },
          { x: 352, n: '04', lbl: 'APPROVE' },
        ].map((s, i) => (
          <g key={s.n} transform={`translate(${s.x}, 128)`}>
            <circle r="22" fill={i < 3 ? '#0e2820' : '#0b1e16'} stroke={strokeMain} strokeWidth="2" />
            <text y="4" textAnchor="middle" fill={strokeMain} fontSize="12" fontFamily="monospace" fontWeight="700">
              {s.n}
            </text>
            <text y="44" textAnchor="middle" fill={inkMid} fontSize="9" fontFamily="monospace">
              {s.lbl}
            </text>
          </g>
        ))}
        {/* Official circular approval stamp */}
        <g transform="translate(330, 56) rotate(-12)">
          <circle r="30" stroke={strokeMain} strokeWidth="2" strokeDasharray="3 3" />
          <circle r="23" stroke={strokeMain} strokeWidth="1" strokeOpacity="0.6" />
          <text y="-2" textAnchor="middle" fill={strokeMain} fontSize="8" fontFamily="monospace" fontWeight="700">
            REVIEWED
          </text>
          <text y="9" textAnchor="middle" fill={inkMid} fontSize="7" fontFamily="monospace">
            PRE-LIST
          </text>
        </g>
        {/* Audit bars */}
        <rect x="68" y="204" width="284" height="24" rx="4" fill="rgba(255,255,255,0.03)" stroke={inkDim} strokeWidth="1" />
        <text x="84" y="220" fill={inkMid} fontSize="9" fontFamily="monospace">
          AUDIT LOG · DISTRICT MATCH · OVERLAP CHECK
        </text>
      </svg>
    );
  }

  if (slug === 'guidelines') {
    return (
      <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
        {/* Two gated account rings connected via protected thread */}
        <line x1="126" y1="122" x2="294" y2="122" stroke={strokeMain} strokeWidth="2" strokeDasharray="6 4" />
        <circle cx="104" cy="122" r="44" fill="#0d2619" stroke={strokeMain} strokeWidth="2" />
        <text x="104" y="119" textAnchor="middle" fill="#fffaf0" fontSize="11" fontFamily="monospace" fontWeight="700">
          OWNER
        </text>
        <text x="104" y="135" textAnchor="middle" fill={strokeMain} fontSize="8" fontFamily="monospace">
          VERIFIED
        </text>
        <circle cx="316" cy="122" r="44" fill="#0d2619" stroke={strokeMain} strokeWidth="2" />
        <text x="316" y="119" textAnchor="middle" fill="#fffaf0" fontSize="11" fontFamily="monospace" fontWeight="700">
          BUYER
        </text>
        <text x="316" y="135" textAnchor="middle" fill={strokeMain} fontSize="8" fontFamily="monospace">
          AUTH-ONLY
        </text>
        {/* Center lock badge */}
        <rect x="176" y="96" width="68" height="52" rx="8" fill="#081a11" stroke={strokeMain} strokeWidth="1.8" />
        <rect x="201" y="121" width="18" height="14" rx="2" fill={strokeMain} />
        <path d="M204 121 V115 A6 6 0 0 1 216 115 V121" stroke={strokeMain} strokeWidth="2" />
        {/* Bottom rule ticks */}
        <text x="210" y="210" textAnchor="middle" fill={inkMid} fontSize="9.5" fontFamily="monospace">
          NO GUEST ACCESS · NO SPAM · REAL DEEDS ONLY
        </text>
        <line x1="88" y1="224" x2="332" y2="224" stroke={inkDim} strokeWidth="1" />
      </svg>
    );
  }

  // malpot
  return (
    <svg viewBox="0 0 420 260" className="w-full h-auto" fill="none" aria-hidden="true">
      {/* Formal Lalpurja / Malpot transfer certificate linework */}
      <rect x="64" y="34" width="292" height="192" rx="6" fill="#0b1f16" stroke={strokeMain} strokeWidth="2" />
      <rect x="74" y="44" width="272" height="172" rx="3" stroke={inkDim} strokeWidth="1" />
      {/* Crest header */}
      <circle cx="210" cy="84" r="22" fill={strokeMain} fillOpacity="0.16" stroke={strokeMain} strokeWidth="1.8" />
      <path d="M210 68 L215 80 L227 80 L217 88 L221 99 L210 92 L199 99 L203 88 L193 80 L205 80 Z" fill={strokeMain} fillOpacity="0.8" />
      <text x="210" y="126" textAnchor="middle" fill="#fffaf0" fontSize="13" fontFamily="monospace" fontWeight="700">
        MALPOT HANDOFF
      </text>
      <line x1="118" y1="142" x2="302" y2="142" stroke={inkDim} strokeWidth="1.2" />
      <line x1="118" y1="162" x2="262" y2="162" stroke={inkDim} strokeWidth="1.2" />
      <line x1="118" y1="182" x2="242" y2="182" stroke={inkDim} strokeWidth="1.2" />
      {/* Wax seal */}
      <circle cx="298" cy="176" r="22" fill={strokeMain} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.8" />
      <text x="298" y="180" textAnchor="middle" fill={strokeMain} fontSize="8" fontFamily="monospace" fontWeight="700">
        DEED
      </text>
    </svg>
  );
}
