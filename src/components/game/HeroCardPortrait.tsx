import type { CharacterDef } from '@/lib/game/characters';

export default function HeroCardPortrait({ hero }: { hero: CharacterDef }) {
  return (
    <div className="relative mx-auto h-24 w-full overflow-hidden rounded-xl border border-white/20 bg-black/30 shadow-inner">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/game/heroes/${hero.id}.jpg`}
        alt={hero.name}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/65 to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
