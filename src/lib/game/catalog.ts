import type {
  ActiveOrder,
  BuildingDef,
  DistrictDef,
  DistrictId,
  GameSaveState,
  PlacedTile,
  QuestDef,
  SkinDef,
  SkinId,
} from './types';

export const GRID_SIZE = 14;

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'chiya_stall',
    name: 'Chiya Passal',
    nepaliTag: 'चिया पसल',
    category: 'shop',
    cost: 250,
    incomePerCycle: 14,
    cycleSeconds: 22,
    beauty: 4,
    xp: 10,
    description: 'Steaming masala chiya corner with warm awning.',
    accent: '#d97706',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -1,
    unlockLevel: 1,
  },
  {
    id: 'momo_shop',
    name: 'Momo Corner',
    nepaliTag: 'मःम पसल',
    category: 'shop',
    cost: 1800,
    incomePerCycle: 46,
    cycleSeconds: 32,
    beauty: 6,
    xp: 22,
    description: 'Neighborhood favorite earning steady foot traffic.',
    accent: '#dc2626',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -2,
    unlockLevel: 2,
  },
  {
    id: 'newari_home',
    name: 'Newari House',
    nepaliTag: 'नेवारी घर',
    category: 'home',
    cost: 1200,
    incomePerCycle: 34,
    cycleSeconds: 34,
    beauty: 10,
    xp: 20,
    description: 'Carved timber windows and sloped jhingati roof.',
    accent: '#a83228',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -1,
    unlockLevel: 2,
  },
  {
    id: 'homestay',
    name: 'Heritage Stay',
    nepaliTag: 'होमस्टे',
    category: 'home',
    cost: 6800,
    incomePerCycle: 105,
    cycleSeconds: 42,
    beauty: 16,
    xp: 45,
    description: 'Multi-story courtyard guesthouse for valley visitors.',
    accent: '#0284c7',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -2,
    unlockLevel: 4,
  },
  {
    id: 'orchard',
    name: 'Terrace Orchard',
    nepaliTag: 'बगैंचा',
    category: 'shop',
    cost: 480,
    incomePerCycle: 24,
    cycleSeconds: 30,
    beauty: 9,
    xp: 16,
    description: 'Lush hillside orchard growing seasonal fruit.',
    accent: '#16a34a',
    upgradable: true,
    maxLevel: 5,
    energyDelta: 0,
    unlockLevel: 1,
  },
  {
    id: 'stupa',
    name: 'Peace Stupa',
    nepaliTag: 'स्तूप',
    category: 'civic',
    cost: 12500,
    incomePerCycle: 45,
    cycleSeconds: 48,
    beauty: 26,
    xp: 60,
    description: 'Iconic whitewashed dome topped with golden spire.',
    accent: '#e6b35a',
    upgradable: true,
    maxLevel: 5,
    energyDelta: 0,
    unlockLevel: 5,
  },
  {
    id: 'solar_grid',
    name: 'Solar Roof',
    nepaliTag: 'सोलार',
    category: 'civic',
    cost: 3500,
    incomePerCycle: 64,
    cycleSeconds: 36,
    beauty: 8,
    xp: 30,
    description: 'Clean Himalayan sunshine power station.',
    accent: '#2563eb',
    upgradable: true,
    maxLevel: 5,
    energyDelta: 6,
    unlockLevel: 3,
  },
  {
    id: 'path_stone',
    name: 'Stone Path',
    nepaliTag: 'ढुङ्गा बाटो',
    category: 'path',
    cost: 40,
    incomePerCycle: 0,
    cycleSeconds: 0,
    beauty: 2,
    xp: 2,
    description: 'Hand-laid cobblestone walkway linking your kitta.',
    accent: '#78716c',
    upgradable: false,
    maxLevel: 1,
  },
];

export const BUILDING_MAP: Record<string, BuildingDef> = Object.fromEntries(
  BUILDINGS.map((b) => [b.id, b])
);

export const SKINS: SkinDef[] = [
  {
    id: 'classic',
    name: 'Classic Newari',
    description: 'Warm red brick, carved dark timber & terracotta tile.',
    unlockCost: 0,
    wallColor: '#c25b43',
    wallShade: '#8c3b29',
    roofColor: '#6d3124',
    roofShade: '#4a1f16',
    trimColor: '#3b2416',
    awningColor: '#a83228',
    glowColor: '#ffe194',
    badgeColor: '#c25b43',
    previewBg: 'linear-gradient(135deg, #c25b43, #6d3124)',
  },
  {
    id: 'golden',
    name: 'Golden Pagoda',
    description: 'Gilded brass aura, golden shimmer & +15% coin yield.',
    unlockCost: 8500,
    wallColor: '#f3ead8',
    wallShade: '#c9bc9e',
    roofColor: '#d9a43d',
    roofShade: '#a1731f',
    trimColor: '#6e4d12',
    awningColor: '#b91c1c',
    glowColor: '#fff2b3',
    badgeColor: '#e6b35a',
    previewBg: 'linear-gradient(135deg, #f3ead8, #d9a43d)',
  },
  {
    id: 'tihar',
    name: 'Tihar Lights',
    description: 'Midnight marigold glow, festival lights & +30% coin yield.',
    unlockCost: 28000,
    wallColor: '#b84a39',
    wallShade: '#7d2f24',
    roofColor: '#2d3561',
    roofShade: '#1b2040',
    trimColor: '#f59e0b',
    awningColor: '#ea580c',
    glowColor: '#ffbe0b',
    badgeColor: '#f59e0b',
    previewBg: 'linear-gradient(135deg, #2d3561, #f59e0b)',
  },
  {
    id: 'slate',
    name: 'Himalayan Slate',
    description: 'Mountain mist, drifting snow motes & +20% coin yield.',
    unlockCost: 15000,
    wallColor: '#dbe2e6',
    wallShade: '#9aa8b0',
    roofColor: '#33525e',
    roofShade: '#1f343d',
    trimColor: '#1e293b',
    awningColor: '#0f766e',
    glowColor: '#bae6fd',
    badgeColor: '#0f766e',
    previewBg: 'linear-gradient(135deg, #dbe2e6, #33525e)',
  },
];

export const SKIN_MAP: Record<SkinId, SkinDef> = Object.fromEntries(
  SKINS.map((s) => [s.id, s])
) as Record<SkinId, SkinDef>;

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'kathmandu',
    name: 'Kathmandu',
    groundA: '#7bb661',
    groundB: '#6da854',
    borderColor: '#4c3828',
    skyTop: '#0d261c',
    skyBottom: '#1c4734',
    waterColor: '#3fa7d6',
    bonusLabel: '+10% Shop Coins',
  },
  {
    id: 'patan',
    name: 'Patan',
    groundA: '#82b366',
    groundB: '#73a358',
    borderColor: '#5c3b28',
    skyTop: '#1d1c2e',
    skyBottom: '#3c2f4a',
    waterColor: '#4ba3c3',
    bonusLabel: '+15% Stupa Beauty',
  },
  {
    id: 'bhaktapur',
    name: 'Bhaktapur',
    groundA: '#8ab865',
    groundB: '#7aa657',
    borderColor: '#693c28',
    skyTop: '#2a1a17',
    skyBottom: '#593326',
    waterColor: '#4f9ec4',
    bonusLabel: '+15% Home Rent',
  },
  {
    id: 'pokhara',
    name: 'Pokhara',
    groundA: '#6ab87e',
    groundB: '#5ba86e',
    borderColor: '#364d47',
    skyTop: '#0c2333',
    skyBottom: '#1d4d63',
    waterColor: '#22a6b3',
    bonusLabel: '+15% Orchard Yield',
  },
  {
    id: 'chitwan',
    name: 'Chitwan',
    groundA: '#92be58',
    groundB: '#82ad4b',
    borderColor: '#4d4126',
    skyTop: '#172611',
    skyBottom: '#374f21',
    waterColor: '#45a1a6',
    bonusLabel: '+10% All Yields',
  },
];

export const DISTRICT_MAP: Record<DistrictId, DistrictDef> = Object.fromEntries(
  DISTRICTS.map((d) => [d.id, d])
) as Record<DistrictId, DistrictDef>;

export const QUESTS: QuestDef[] = [
  { id: 'collect_10', title: 'Collect income 10 times', rewardCoins: 75, target: 10, metric: 'collected' },
  { id: 'build_8', title: 'Grow your town to 8 structures', rewardCoins: 110, target: 8, metric: 'buildings' },
  { id: 'shops_4', title: 'Run 4 active shops or orchards', rewardCoins: 140, target: 4, metric: 'shops' },
  { id: 'upgrade_3', title: 'Upgrade buildings 3 times', rewardCoins: 160, target: 3, metric: 'upgrades' },
  { id: 'beauty_120', title: 'Reach 120 Valley Beauty', rewardCoins: 190, target: 120, metric: 'beauty' },
  { id: 'collect_40', title: 'Collect income 40 times', rewardCoins: 220, target: 40, metric: 'collected' },
  { id: 'build_14', title: 'Expand to 14 structures', rewardCoins: 260, target: 14, metric: 'buildings' },
  { id: 'shops_8', title: 'Operate 8 shops or orchards', rewardCoins: 300, target: 8, metric: 'shops' },
  { id: 'skin_2', title: 'Unlock a 2nd building skin', rewardCoins: 200, target: 2, metric: 'skins' },
  { id: 'upgrade_10', title: 'Complete 10 building upgrades', rewardCoins: 380, target: 10, metric: 'upgrades' },
  { id: 'beauty_250', title: 'Reach 250 Valley Beauty', rewardCoins: 450, target: 250, metric: 'beauty' },
  { id: 'build_22', title: 'Build a 22-structure town', rewardCoins: 520, target: 22, metric: 'buildings' },
  { id: 'collect_120', title: 'Collect income 120 times', rewardCoins: 550, target: 120, metric: 'collected' },
  { id: 'skin_3', title: 'Unlock 3 building skins', rewardCoins: 480, target: 3, metric: 'skins' },
];

export const GAME_SAVE_KEY = 'kv_kittatown_save_v2';

export function createInitialGameState(): GameSaveState {
  const now = Date.now();
  const starterTiles: PlacedTile[] = [
    // Humble LV 1 starter lane (4 cobblestone tiles)
    { x: 6, y: 7, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 7, y: 7, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 6, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 7, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    // True LV 1 starter stalls only — earn your way up to Houses, Stupa & Heritage Stay!
    { x: 6, y: 6, buildingId: 'chiya_stall', level: 1, lastCollectedAt: now - 19_000 },
    { x: 7, y: 6, buildingId: 'orchard', level: 1, lastCollectedAt: now - 8_000 },
  ];

  return {
    version: 1,
    townName: 'My Kitta Plot',
    districtId: 'kathmandu',
    globalSkin: 'classic',
    unlockedSkins: ['classic'],
    unlockedCharacters: ['aarav_surveyor'],
    activeCharacters: ['aarav_surveyor'],
    characterLevels: { aarav_surveyor: 1 },
    coins: 60,
    xp: 0,
    totalCollected: 0,
    totalUpgrades: 0,
    claimedQuests: [],
    tiles: starterTiles,
    savedAt: now,
  };
}

/** Escalating cost per owned copy so players can't spam cheap duplicates forever */
export function getBuildingCost(def: BuildingDef, tiles: PlacedTile[]): number {
  const owned = tiles.filter((t) => t.buildingId === def.id).length;
  const mult = def.category === 'path' ? 1.1 : 1.55;
  return Math.round(def.cost * Math.pow(mult, owned));
}

/** Fair 50% refund based on the actual cost of the most recently bought copy */
export function getBuildingRefund(def: BuildingDef, tiles: PlacedTile[]): number {
  const owned = Math.max(1, tiles.filter((t) => t.buildingId === def.id).length);
  const mult = def.category === 'path' ? 1.1 : 1.55;
  return Math.round(def.cost * Math.pow(mult, owned - 1) * 0.5);
}

export function getUpgradeCost(def: BuildingDef, currentLevel: number): number {
  return Math.round(def.cost * (2.2 + currentLevel * 1.8));
}

export function getCycleIncome(
  def: BuildingDef,
  level: number,
  districtId: DistrictId
): number {
  if (def.incomePerCycle <= 0) return 0;
  let mult = 1 + (level - 1) * 0.65;
  if (districtId === 'kathmandu' && def.category === 'shop') mult *= 1.1;
  if (districtId === 'patan' && def.id === 'stupa') mult *= 1.15;
  if (districtId === 'bhaktapur' && def.category === 'home') mult *= 1.15;
  if (districtId === 'pokhara' && def.id === 'orchard') mult *= 1.15;
  if (districtId === 'chitwan') mult *= 1.1;
  return Math.round(def.incomePerCycle * mult);
}

export function isTileReady(tile: PlacedTile, nowMs: number): boolean {
  const def = BUILDING_MAP[tile.buildingId];
  if (!def || def.cycleSeconds <= 0) return false;
  return nowMs - tile.lastCollectedAt >= def.cycleSeconds * 1000;
}

export function getTileProgress(tile: PlacedTile, nowMs: number): number {
  const def = BUILDING_MAP[tile.buildingId];
  if (!def || def.cycleSeconds <= 0) return 0;
  return Math.max(0, Math.min(1, (nowMs - tile.lastCollectedAt) / (def.cycleSeconds * 1000)));
}

/** Real income bonus so premium skins are genuinely worth saving for! */
export function getSkinIncomeMultiplier(skinId: SkinId): number {
  if (skinId === 'golden') return 1.15;
  if (skinId === 'slate') return 1.2;
  if (skinId === 'tihar') return 1.3;
  return 1;
}

/** Real beauty bonus from premium skins */
export function getSkinBeautyMultiplier(skinId: SkinId): number {
  if (skinId === 'golden') return 1.15;
  if (skinId === 'slate') return 1.25;
  if (skinId === 'tihar') return 1.35;
  return 1;
}

export function getTotalBeauty(tiles: PlacedTile[]): number {
  return tiles.reduce((sum, t) => {
    const def = BUILDING_MAP[t.buildingId];
    return sum + (def ? def.beauty * t.level : 0);
  }, 0);
}

export function getPlayerLevel(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 280)) + 1);
}

export function getLevelProgress(xp: number): {
  level: number;
  current: number;
  needed: number;
  pct: number;
} {
  const level = getPlayerLevel(xp);
  const floorXp = (level - 1) * (level - 1) * 280;
  const nextXp = level * level * 280;
  const current = Math.max(0, xp - floorXp);
  const needed = Math.max(1, nextXp - floorXp);
  return {
    level,
    current,
    needed,
    pct: Math.min(100, Math.round((current / needed) * 100)),
  };
}

export function getLevelRewardCoins(newLevel: number): number {
  return Math.max(60, newLevel * 60);
}

/** Real spatial strategy: road connection + neighboring building synergies! */
export function getTileSynergy(
  tile: PlacedTile,
  allTiles: PlacedTile[]
): { mult: number; roadConnected: boolean; tags: string[] } {
  const def = BUILDING_MAP[tile.buildingId];
  if (!def || def.incomePerCycle <= 0) {
    return { mult: 1, roadConnected: true, tags: [] };
  }

  let mult = 1;
  const tags: string[] = [];
  let roadConnected = false;
  let hasStupa = false;
  let hasOrchard = false;
  let hasSolar = false;
  let hasCrowd = false;

  for (const other of allTiles) {
    if (other.x === tile.x && other.y === tile.y) continue;
    const dist = Math.abs(other.x - tile.x) + Math.abs(other.y - tile.y);
    if (other.buildingId === 'path_stone' && dist === 1) roadConnected = true;
    if (other.buildingId === 'stupa' && dist <= 2) hasStupa = true;
    if (other.buildingId === 'orchard' && dist === 1) hasOrchard = true;
    if (other.buildingId === 'solar_grid' && dist <= 2) hasSolar = true;
    if (
      (other.buildingId === 'newari_home' || other.buildingId === 'homestay') &&
      dist === 1
    ) {
      hasCrowd = true;
    }
  }

  if (def.category === 'shop' || def.category === 'home') {
    if (!roadConnected) {
      mult *= 0.65;
      tags.push('No Road -35%');
    } else {
      tags.push('Road ✓');
    }
  }
  if (hasStupa && tile.buildingId !== 'stupa') {
    mult *= 1.3;
    tags.push('Stupa +30%');
  }
  if (hasOrchard && def.category === 'shop' && tile.buildingId !== 'orchard') {
    mult *= 1.2;
    tags.push('Fresh +20%');
  }
  if (hasSolar && tile.buildingId !== 'solar_grid') {
    mult *= 1.25;
    tags.push('Solar +25%');
  }
  if (hasCrowd && def.category === 'shop') {
    mult *= 1.15;
    tags.push('Crowd +15%');
  }

  return { mult: Math.round(mult * 100) / 100, roadConnected, tags };
}

/** Town-wide clean energy balance from Solar Roofs vs shops/homes */
export function getTownPowerBalance(tiles: PlacedTile[]): {
  produced: number;
  used: number;
  balance: number;
  bonusActive: boolean;
} {
  let produced = 0;
  let used = 0;
  for (const t of tiles) {
    const def = BUILDING_MAP[t.buildingId];
    if (!def || !def.energyDelta) continue;
    if (def.energyDelta > 0) produced += def.energyDelta * t.level;
    else used += Math.abs(def.energyDelta);
  }
  const balance = produced - used;
  return { produced, used, balance, bonusActive: produced > 0 && balance >= 0 };
}

const ORDER_CUSTOMERS = ['Aarav', 'Maya Didi', 'Bikram', 'Sita', 'Capt. Veer', 'Kiran', 'Anjali'];
const ORDER_ITEMS: Record<string, string> = {
  chiya_stall: 'Chiya',
  momo_shop: 'Momo',
  orchard: 'Fruit Box',
  newari_home: 'Courtyard Rent',
  homestay: 'Guest Stay',
};

export function generateOrder(tiles: PlacedTile[], seq: number, nowMs: number): ActiveOrder | null {
  const eligible = tiles.filter((t) => ORDER_ITEMS[t.buildingId]);
  if (eligible.length === 0) return null;
  const pick = eligible[Math.floor(Math.random() * eligible.length)];
  const def = BUILDING_MAP[pick.buildingId];
  const targetCount = pick.buildingId === 'chiya_stall' || pick.buildingId === 'momo_shop' ? 3 : 2;
  const rewardCoins = Math.round((def?.incomePerCycle || 20) * targetCount * 1.25 + 15);
  return {
    id: seq,
    customerName: ORDER_CUSTOMERS[seq % ORDER_CUSTOMERS.length],
    buildingId: pick.buildingId,
    itemLabel: ORDER_ITEMS[pick.buildingId],
    targetCount,
    progress: 0,
    rewardCoins,
    rewardXp: 25 + targetCount * 10,
    expiresAt: nowMs + 110_000,
  };
}
