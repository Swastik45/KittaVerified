export const BUILDING_SPRITE_URLS: Record<string, string> = {
  chiya_stall: '/game/buildings/chiya_stall.png',
  momo_shop: '/game/buildings/momo_shop.png',
  newari_home: '/game/buildings/newari_home.png',
  homestay: '/game/buildings/homestay.png',
  orchard: '/game/buildings/orchard.png',
  stupa: '/game/buildings/stupa.png',
  pine_tree: '/game/buildings/pine_tree.png',
};

const spriteCache = new Map<string, HTMLImageElement>();
const loadingStarted = new Set<string>();

/**
 * Returns the loaded HTMLImageElement for a building sprite if ready,
 * triggering lazy background preload on first access.
 */
export function getBuildingSprite(buildingId: string): HTMLImageElement | null {
  const url = BUILDING_SPRITE_URLS[buildingId];
  if (!url || typeof Image === 'undefined') return null;

  const existing = spriteCache.get(buildingId);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }

  if (!loadingStarted.has(buildingId)) {
    loadingStarted.add(buildingId);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.onload = () => {
      spriteCache.set(buildingId, img);
    };
  }

  return null;
}

export function preloadAllBuildingSprites(): void {
  if (typeof Image === 'undefined') return;
  for (const id of Object.keys(BUILDING_SPRITE_URLS)) {
    getBuildingSprite(id);
  }
}

const heroCache = new Map<string, HTMLImageElement>();
const heroLoading = new Set<string>();

export const HERO_PORTRAIT_URLS: Record<string, string> = {
  aarav_surveyor: '/game/heroes/aarav_surveyor.jpg',
  maya_chiya: '/game/heroes/maya_chiya.jpg',
  bikram_mason: '/game/heroes/bikram_mason.jpg',
  sita_guide: '/game/heroes/sita_guide.jpg',
  gurkha_captain: '/game/heroes/gurkha_captain.jpg',
};

export function getHeroPortrait(heroId: string): HTMLImageElement | null {
  const url = HERO_PORTRAIT_URLS[heroId];
  if (!url || typeof Image === 'undefined') return null;
  const existing = heroCache.get(heroId);
  if (existing && existing.complete && existing.naturalWidth > 0) return existing;
  if (!heroLoading.has(heroId)) {
    heroLoading.add(heroId);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.onload = () => {
      heroCache.set(heroId, img);
    };
  }
  return null;
}

export function preloadAllHeroPortraits(): void {
  if (typeof Image === 'undefined') return;
  for (const id of Object.keys(HERO_PORTRAIT_URLS)) {
    getHeroPortrait(id);
  }
}

const heroSpriteCache = new Map<string, HTMLImageElement>();
const heroSpriteLoading = new Set<string>();

export const HERO_SPRITE_IDS = [
  'aarav_surveyor',
  'maya_chiya',
  'bikram_mason',
  'sita_guide',
  'gurkha_captain',
] as const;

export function getHeroSprite(
  heroId: string,
  frame: 'idle' | 'walk'
): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const key = `${heroId}_${frame}`;
  const existing = heroSpriteCache.get(key);
  if (existing && existing.complete && existing.naturalWidth > 0) return existing;
  if (!heroSpriteLoading.has(key)) {
    heroSpriteLoading.add(key);
    const img = new Image();
    img.decoding = 'async';
    img.src = `/game/sprites/${key}.png`;
    img.onload = () => {
      heroSpriteCache.set(key, img);
    };
  }
  return null;
}

export function preloadAllHeroSprites(): void {
  if (typeof Image === 'undefined') return;
  for (const id of HERO_SPRITE_IDS) {
    getHeroSprite(id, 'idle');
    getHeroSprite(id, 'walk');
  }
}
