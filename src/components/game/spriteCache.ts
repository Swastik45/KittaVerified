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
