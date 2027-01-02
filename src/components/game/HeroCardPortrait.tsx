import type { CharacterDef } from '@/lib/game/characters';

export default function HeroCardPortrait({ hero }: { hero: CharacterDef }) {
  return (
    <svg
      viewBox="0 0 80 84"
      className="h-20 w-20 mx-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
      role="img"
      aria-label={`${hero.name} portrait`}
    >
      {/* Subtle radial glow behind character */}
      <defs>
        <radialGradient id={`hg-${hero.id}`} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor={hero.accent} stopOpacity="0.42" />
          <stop offset="100%" stopColor={hero.accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="42" r="34" fill={`url(#hg-${hero.id})`} />

      {/* Ground shadow */}
      <ellipse cx="40" cy="73" rx="18" ry="5" fill="rgba(0,0,0,0.35)" />

      {/* Backpack for Sita */}
      {hero.prop === 'backpack' ? (
        <rect x="20" y="42" width="12" height="19" rx="3" fill="#b45309" stroke="#451a03" strokeWidth="1.4" />
      ) : null}

      {/* Torso */}
      <rect
        x="27"
        y="40"
        width="26"
        height="27"
        rx="7"
        fill={hero.outfitPrimary}
        stroke="rgba(0,0,0,0.45)"
        strokeWidth="1.5"
      />
      {/* Patuka sash */}
      <rect x="26.5" y="54" width="27" height="6" rx="1.5" fill={hero.sashColor} />
      {/* Collar */}
      <polygon points="34,40 40,47 46,40" fill={hero.outfitSecondary} />

      {/* Survey pole / kettle / mallet props */}
      {hero.prop === 'survey_pole' ? (
        <g>
          <line x1="58" y1="70" x2="60" y2="12" stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="59" y1="42" x2="59.5" y2="28" stroke="#dc2626" strokeWidth="3.5" />
          <line x1="59.7" y1="20" x2="60" y2="12" stroke="#dc2626" strokeWidth="3.5" />
        </g>
      ) : null}
      {hero.prop === 'kettle' ? (
        <g>
          <circle cx="57" cy="56" r="7" fill="#e6b35a" stroke="#6e4d12" strokeWidth="1.4" />
          <path d="M55 47 Q53 42 56 38" stroke="rgba(255,255,255,0.7)" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      ) : null}
      {hero.prop === 'mallet' ? (
        <g>
          <line x1="56" y1="60" x2="60" y2="38" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <rect x="52" y="33" width="14" height="8" rx="2" fill="#d4a038" stroke="#451a03" strokeWidth="1.2" />
        </g>
      ) : null}
      {hero.prop === 'khukuri' ? (
        <path
          d="M27 57 Q15 62 19 72"
          stroke="#e2e8f0"
          strokeWidth="3.8"
          fill="none"
          strokeLinecap="round"
        />
      ) : null}

      {/* Head */}
      <circle cx="40" cy="29" r="13.5" fill={hero.skinTone} stroke="rgba(0,0,0,0.35)" strokeWidth="1.4" />
      {/* Hair */}
      <path d="M26.8 27 A13.5 13.5 0 0 1 53.2 27 Z" fill={hero.hairColor} />

      {/* Eyes + smile */}
      <circle cx="35.5" cy="29.5" r="1.9" fill="#1f1610" />
      <circle cx="44.5" cy="29.5" r="1.9" fill="#1f1610" />
      <path d="M36 34.5 Q40 38 44 34.5" stroke="#7c3f2c" strokeWidth="1.6" fill="none" strokeLinecap="round" />

      {/* Headgear */}
      {hero.hat === 'topi' ? (
        <g>
          <polygon points="27,22 53,22 50,9 30,10.5" fill="#b91c1c" />
          <rect x="29" y="15.5" width="22" height="3.2" fill="#f3cb68" />
          <rect x="30" y="11" width="20" height="2.6" fill="#1d4e89" />
        </g>
      ) : null}
      {hero.hat === 'shawl' ? (
        <path d="M26 24 Q40 12 54 24 L51 17 Q40 10 29 17 Z" fill="#b91c1c" stroke="#fde68a" strokeWidth="1" />
      ) : null}
      {hero.hat === 'mason_cap' ? (
        <g>
          <path d="M26 22 A14 14 0 0 1 54 22 Z" fill="#1e3a5f" />
          <rect x="26" y="20" width="32" height="4.5" rx="2" fill="#f59e0b" />
        </g>
      ) : null}
      {hero.hat === 'trek_hood' ? (
        <g>
          <path d="M25.5 23 A14.5 14.5 0 0 1 54.5 23 Z" fill="#0f766e" />
          <circle cx="40" cy="8" r="4" fill="#5eead4" />
        </g>
      ) : null}
      {hero.hat === 'gurkha' ? (
        <g>
          <ellipse cx="40" cy="21" rx="20" ry="4.5" fill="#2d3b26" />
          <polygon points="29,21 51,21 48,7 32,7" fill="#2d3b26" />
          <circle cx="44" cy="15" r="3" fill="#f3cb68" />
        </g>
      ) : null}
    </svg>
  );
}
