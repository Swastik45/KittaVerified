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
    cost: 60,
    incomePerCycle: 18,
    cycleSeconds: 12,
    beauty: 4,
    xp: 15,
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
    cost: 140,
    incomePerCycle: 42,
    cycleSeconds: 18,
    beauty: 6,
    xp: 28,
    description: 'Neighborhood favorite earning steady foot traffic.',
    accent: '#dc2626',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -2,
    unlockLevel: 1,
  },
  {
    id: 'newari_home',
    name: 'Newari House',
    nepaliTag: 'नेवारी घर',
    category: 'home',
    cost: 120,
    incomePerCycle: 28,
    cycleSeconds: 20,
    beauty: 10,
    xp: 25,
    description: 'Carved timber windows and sloped jhingati roof.',
    accent: '#a83228',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -1,
    unlockLevel: 1,
  },
  {
    id: 'homestay',
    name: 'Heritage Stay',
    nepaliTag: 'होमस्टे',
    category: 'home',
    cost: 280,
    incomePerCycle: 85,
    cycleSeconds: 25,
    beauty: 16,
    xp: 55,
    description: 'Multi-story courtyard guesthouse for valley visitors.',
    accent: '#0284c7',
    upgradable: true,
    maxLevel: 5,
    energyDelta: -2,
    unlockLevel: 3,
  },
  {
    id: 'orchard',
    name: 'Terrace Orchard',
    nepaliTag: 'बगैंचा',
    category: 'shop',
    cost: 95,
    incomePerCycle: 30,
    cycleSeconds: 16,
    beauty: 9,
    xp: 20,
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
    cost: 220,
    incomePerCycle: 20,
    cycleSeconds: 22,
    beauty: 26,
    xp: 60,
    description: 'Iconic whitewashed dome topped with golden spire.',
    accent: '#e6b35a',
    upgradable: true,
    maxLevel: 5,
    energyDelta: 0,
    unlockLevel: 4,
  },
  {
    id: 'solar_grid',
    name: 'Solar Roof',
    nepaliTag: 'सोलार',
    category: 'civic',
    cost: 180,
    incomePerCycle: 56,
    cycleSeconds: 20,
    beauty: 8,
    xp: 35,
    description: 'Clean Himalayan sunshine power station.',
    accent: '#2563eb',
    upgradable: true,
    maxLevel: 5,
    energyDelta: 6,
    unlockLevel: 2,
  },
  {
    id: 'path_stone',
    name: 'Stone Path',
    nepaliTag: 'ढुङ्गा बाटो',
    category: 'path',
    cost: 15,
    incomePerCycle: 0,
    cycleSeconds: 0,
    beauty: 2,
    xp: 4,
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
    description: 'Ivory plaster walls with burnished brass & gilded roofs.',
    unlockCost: 450,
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
    description: 'Festive midnight-indigo trim glowing with marigold string lights.',
    unlockCost: 650,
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
    description: 'Crisp mountain stone with cool teal-slate shingles.',
    unlockCost: 520,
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
  { id: 'build_6', title: 'Grow your plot to 6 structures', rewardCoins: 180, target: 6, metric: 'buildings' },
  { id: 'shops_3', title: 'Open 3 shops or orchards', rewardCoins: 240, target: 3, metric: 'shops' },
  { id: 'upgrade_2', title: 'Upgrade any buildings twice', rewardCoins: 220, target: 2, metric: 'upgrades' },
  { id: 'collect_5', title: 'Collect income 5 times', rewardCoins: 150, target: 5, metric: 'collected' },
  { id: 'beauty_60', title: 'Reach 60 Valley Beauty', rewardCoins: 350, target: 60, metric: 'beauty' },
  { id: 'skin_2', title: 'Unlock a 2nd building skin', rewardCoins: 300, target: 2, metric: 'skins' },
];

export const GAME_SAVE_KEY = 'kv_kittatown_save_v1';

export function createInitialGameState(): GameSaveState {
  const now = Date.now();
  const starterTiles: PlacedTile[] = [
    // Main courtyard loop road (4-connected so heroes walk a real lively circuit!)
    { x: 5, y: 6, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 6, y: 6, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 7, y: 6, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 8, y: 6, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 5, y: 7, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 8, y: 7, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 5, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 6, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 7, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    { x: 8, y: 8, buildingId: 'path_stone', level: 1, lastCollectedAt: now },
    // Village center landmarks & shops ringing the plaza
    { x: 6, y: 5, buildingId: 'stupa', level: 1, lastCollectedAt: now - 24_000 },
    { x: 7, y: 5, buildingId: 'newari_home', level: 1, lastCollectedAt: now - 25_000 },
    { x: 6, y: 7, buildingId: 'chiya_stall', level: 1, lastCollectedAt: now - 15_000 },
    { x: 7, y: 7, buildingId: 'momo_shop', level: 1, lastCollectedAt: now - 19_000 },
    { x: 4, y: 6, buildingId: 'homestay', level: 1, lastCollectedAt: now - 28_000 },
    { x: 9, y: 7, buildingId: 'orchard', level: 1, lastCollectedAt: now - 18_000 },
    { x: 6, y: 9, buildingId: 'orchard', level: 1, lastCollectedAt: now - 18_000 },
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
    coins: 280,
    xp: 45,
    totalCollected: 0,
    totalUpgrades: 0,
    claimedQuests: [],
    tiles: starterTiles,
    savedAt: now,
  };
}

export function getUpgradeCost(def: BuildingDef, currentLevel: number): number {
  return Math.round(def.cost * (0.9 + currentLevel * 0.85));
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

export function getTotalBeauty(tiles: PlacedTile[]): number {
  return tiles.reduce((sum, t) => {
    const def = BUILDING_MAP[t.buildingId];
    return sum + (def ? def.beauty * t.level : 0);
  }, 0);
}

export function getPlayerLevel(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 40)) + 1);
}

export function getLevelProgress(xp: number): {
  level: number;
  current: number;
  needed: number;
  pct: number;
} {
  const level = getPlayerLevel(xp);
  const floorXp = (level - 1) * (level - 1) * 40;
  const nextXp = level * level * 40;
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
  return Math.max(100, newLevel * 120);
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
  const targetCount = pick.buildingId === 'chiya_stall' || pick.buildingId === 'momo_shop' ? 2 : 1;
  const rewardCoins = Math.round((def?.incomePerCycle || 25) * targetCount * 1.85 + 25);
  return {
    id: seq,
    customerName: ORDER_CUSTOMERS[seq % ORDER_CUSTOMERS.length],
    buildingId: pick.buildingId,
    itemLabel: ORDER_ITEMS[pick.buildingId],
    targetCount,
    progress: 0,
    rewardCoins,
    rewardXp: 35 + targetCount * 15,
    expiresAt: nowMs + 90_000,
  };
}
