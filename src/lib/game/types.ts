export type BuildingCategory = 'shop' | 'home' | 'civic' | 'nature' | 'path';

export type SkinId = 'classic' | 'golden' | 'tihar' | 'slate';

export type DistrictId = 'kathmandu' | 'patan' | 'bhaktapur' | 'pokhara' | 'chitwan';

export interface BuildingDef {
  id: string;
  name: string;
  nepaliTag: string;
  category: BuildingCategory;
  cost: number;
  incomePerCycle: number; // Coins earned per harvest cycle
  cycleSeconds: number;
  beauty: number;
  xp: number;
  description: string;
  accent: string;
  upgradable: boolean;
  maxLevel: number;
  energyDelta?: number; // + generated, - consumed
  unlockLevel?: number; // player LV required to build new copies
}

export interface ActiveOrder {
  id: number;
  customerName: string;
  buildingId: string;
  itemLabel: string;
  targetCount: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  expiresAt: number;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  description: string;
  unlockCost: number;
  wallColor: string;
  wallShade: string;
  roofColor: string;
  roofShade: string;
  trimColor: string;
  awningColor: string;
  glowColor: string;
  badgeColor: string;
  previewBg: string;
}

export interface DistrictDef {
  id: DistrictId;
  name: string;
  groundA: string;
  groundB: string;
  borderColor: string;
  skyTop: string;
  skyBottom: string;
  waterColor: string;
  bonusLabel: string;
}

export interface PlacedTile {
  x: number;
  y: number;
  buildingId: string;
  level: number;
  skinId?: SkinId;
  lastCollectedAt: number;
}

export interface QuestDef {
  id: string;
  title: string;
  rewardCoins: number;
  target: number;
  metric: 'buildings' | 'shops' | 'upgrades' | 'skins' | 'beauty' | 'collected';
}

export interface GameSaveState {
  version: 1;
  townName: string;
  districtId: DistrictId;
  globalSkin: SkinId;
  unlockedSkins: SkinId[];
  unlockedCharacters?: string[];
  activeCharacters?: string[];
  characterLevels?: Record<string, number>;
  coins: number;
  xp: number;
  totalCollected: number;
  totalUpgrades: number;
  claimedQuests: string[];
  tiles: PlacedTile[];
  savedAt: number;
}

export interface FloatingText {
  id: number;
  x: number; // grid x
  y: number; // grid y
  text: string;
  color: string;
  createdAt: number;
  durationMs: number;
}

export interface GameParticle {
  x: number; // world iso x
  y: number; // world iso y
  vx: number;
  vy: number;
  size: number;
  color: string;
  createdAt: number;
  durationMs: number;
  kind: 'dust' | 'sparkle' | 'coin';
}

export interface FlyingCoin {
  id: number;
  startX: number; // screen px
  startY: number; // screen px
  targetX: number;
  targetY: number;
  createdAt: number;
  durationMs: number;
}
