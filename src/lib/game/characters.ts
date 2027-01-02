export type CharacterRarity = 'common' | 'rare' | 'epic';

export type CharacterHat = 'topi' | 'shawl' | 'mason_cap' | 'trek_hood' | 'gurkha';

export type CharacterProp = 'survey_pole' | 'kettle' | 'mallet' | 'backpack' | 'khukuri';

export interface CharacterDef {
  id: string;
  name: string;
  nepaliTitle: string;
  rarity: CharacterRarity;
  role: string;
  perkLabel: string;
  unlockCost: number;
  unlockLevel: number;
  baseUpgradeCost: number;
  maxLevel: number;
  accent: string;
  skinTone: string;
  hairColor: string;
  outfitPrimary: string;
  outfitSecondary: string;
  sashColor: string;
  hat: CharacterHat;
  prop: CharacterProp;
  description: string;
}

export const RARITY_STYLE: Record<
  CharacterRarity,
  { label: string; border: string; bg: string; badge: string; ring: string }
> = {
  common: {
    label: 'COMMON',
    border: 'border-emerald-400/50',
    bg: 'from-emerald-950/90 to-[#0a1d14]',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    ring: 'rgba(110, 231, 183, 0.5)',
  },
  rare: {
    label: 'RARE',
    border: 'border-sky-400/70',
    bg: 'from-sky-950/90 to-[#091826]',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    ring: 'rgba(56, 189, 248, 0.72)',
  },
  epic: {
    label: 'EPIC',
    border: 'border-[#f3cb68]',
    bg: 'from-amber-950/90 via-[#2a190c] to-[#120e08]',
    badge: 'bg-[#f3cb68]/25 text-[#ffe8a3] border-[#f3cb68]/70',
    ring: 'rgba(243, 203, 104, 0.9)',
  },
};

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'aarav_surveyor',
    name: 'Aarav',
    nepaliTitle: 'नापी इन्जिनियर',
    rarity: 'common',
    role: 'Surveyor',
    perkLabel: '+10% Shop Coins',
    unlockCost: 0,
    unlockLevel: 1,
    baseUpgradeCost: 1200,
    maxLevel: 5,
    accent: '#f3cb68',
    skinTone: '#e8b98a',
    hairColor: '#231710',
    outfitPrimary: '#1f5a3e',
    outfitSecondary: '#f4efe4',
    sashColor: '#a83228',
    hat: 'topi',
    prop: 'survey_pole',
    description: 'Measures every kitta boundary to the millimeter with his brass transit rod.',
  },
  {
    id: 'maya_chiya',
    name: 'Maya Didi',
    nepaliTitle: 'चिया साहुनी',
    rarity: 'common',
    role: 'Tea Master',
    perkLabel: '+18% Stall Income',
    unlockCost: 2800,
    unlockLevel: 2,
    baseUpgradeCost: 1800,
    maxLevel: 5,
    accent: '#f97316',
    skinTone: '#eab98f',
    hairColor: '#1f1512',
    outfitPrimary: '#b83228',
    outfitSecondary: '#fde68a',
    sashColor: '#d97706',
    hat: 'shawl',
    prop: 'kettle',
    description: 'Brews cardamom chiya that draws crowds from every corner of the valley.',
  },
  {
    id: 'bikram_mason',
    name: 'Bikram',
    nepaliTitle: 'काष्ठकलाकार',
    rarity: 'rare',
    role: 'Master Mason',
    perkLabel: '-15% Upgrade Cost',
    unlockCost: 6500,
    unlockLevel: 3,
    baseUpgradeCost: 2800,
    maxLevel: 5,
    accent: '#38bdf8',
    skinTone: '#dfa876',
    hairColor: '#231710',
    outfitPrimary: '#355070',
    outfitSecondary: '#e5e7eb',
    sashColor: '#b56576',
    hat: 'mason_cap',
    prop: 'mallet',
    description: 'Carves intricate Newari windows and sloped jhingati roofs for every home.',
  },
  {
    id: 'sita_guide',
    name: 'Sita',
    nepaliTitle: 'हिमाली गाइड',
    rarity: 'rare',
    role: 'Trail Guide',
    perkLabel: '+20% Stupa & Orchard',
    unlockCost: 12000,
    unlockLevel: 4,
    baseUpgradeCost: 4200,
    maxLevel: 5,
    accent: '#2dd4bf',
    skinTone: '#e8b98a',
    hairColor: '#1a120d',
    outfitPrimary: '#0f766e',
    outfitSecondary: '#f5f0e6',
    sashColor: '#f59e0b',
    hat: 'trek_hood',
    prop: 'backpack',
    description: 'Leads travelers straight to your Heritage Stays, stupas, and terrace orchards.',
  },
  {
    id: 'gurkha_captain',
    name: 'Captain Veer',
    nepaliTitle: 'गोर्खा रक्षक',
    rarity: 'epic',
    role: 'Valley Warden',
    perkLabel: '+25% All Yields',
    unlockCost: 25000,
    unlockLevel: 5,
    baseUpgradeCost: 6500,
    maxLevel: 5,
    accent: '#f5cb5c',
    skinTone: '#d99e6b',
    hairColor: '#17110d',
    outfitPrimary: '#3a4d30',
    outfitSecondary: '#1f291c',
    sashColor: '#a83228',
    hat: 'gurkha',
    prop: 'khukuri',
    description: 'Guards verified parcels across the valley — keeps every deal rock-solid.',
  },
];

export const CHARACTER_MAP: Record<string, CharacterDef> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
);

export function getCharacterUpgradeCost(def: CharacterDef, level: number): number {
  return Math.round(def.baseUpgradeCost * (1 + (level - 1) * 0.75));
}

export function getActiveHeroMultipliers(
  activeIds: string[],
  levels: Record<string, number>
): {
  shopMult: number;
  stallMult: number;
  stupaOrchardMult: number;
  allMult: number;
  upgradeDiscount: number;
} {
  let shopMult = 1;
  let stallMult = 1;
  let stupaOrchardMult = 1;
  let allMult = 1;
  let upgradeDiscount = 0;

  for (const id of activeIds) {
    const lv = levels[id] || 1;
    const scale = 1 + (lv - 1) * 0.2;
    if (id === 'aarav_surveyor') shopMult += 0.1 * scale;
    if (id === 'maya_chiya') stallMult += 0.18 * scale;
    if (id === 'bikram_mason') upgradeDiscount = Math.min(0.4, upgradeDiscount + 0.15 * scale);
    if (id === 'sita_guide') stupaOrchardMult += 0.2 * scale;
    if (id === 'gurkha_captain') allMult += 0.25 * scale;
  }

  return { shopMult, stallMult, stupaOrchardMult, allMult, upgradeDiscount };
}
