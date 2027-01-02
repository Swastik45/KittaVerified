'use client';

import './game-ui.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Hammer,
  Lock,
  MapPin,
  Move,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import KittaTownCanvas from '@/components/game/KittaTownCanvas';
import HeroCardPortrait from '@/components/game/HeroCardPortrait';
import { gridToIso } from '@/components/game/isoRenderer';
import {
  CHARACTERS,
  CHARACTER_MAP,
  RARITY_STYLE,
  getActiveHeroMultipliers,
  getCharacterUpgradeCost,
} from '@/lib/game/characters';
import {
  BUILDINGS,
  BUILDING_MAP,
  DISTRICTS,
  DISTRICT_MAP,
  GAME_SAVE_KEY,
  QUESTS,
  SKINS,
  SKIN_MAP,
  createInitialGameState,
  generateOrder,
  getBuildingCost,
  getBuildingRefund,
  getCycleIncome,
  getLevelProgress,
  getLevelRewardCoins,
  getPlayerLevel,
  getSkinBeautyMultiplier,
  getSkinIncomeMultiplier,
  getTileSynergy,
  getTotalBeauty,
  getTownPowerBalance,
  getUpgradeCost,
  isTileReady,
} from '@/lib/game/catalog';
import {
  playCoinSound,
  playPlaceSound,
  playTapSound,
  playUpgradeSound,
  setGameMuted,
} from '@/lib/game/gameAudio';
import type {
  ActiveOrder,
  DistrictId,
  FloatingText,
  FlyingCoin,
  GameParticle,
  GameSaveState,
  QuestDef,
  SkinId,
} from '@/lib/game/types';

type DrawerTab = 'build' | 'heroes' | 'skins' | 'quests' | 'districts';

/** Custom Nepali Rupee (रू) coin badge */
function RupeeBadge({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full border-2 border-[#3c2208] font-extrabold text-[#3c2208] shrink-0 shadow-[0_2px_0_rgba(60,34,8,0.85)]"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.48),
        background: 'linear-gradient(180deg, #fff3a8 0%, #f5b935 60%, #c97e10 100%)',
      }}
    >
      रू
    </span>
  );
}

function SolarThumb() {
  return (
    <svg viewBox="0 0 64 56" className="h-14 w-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.4)]">
      <polygon points="32,48 6,36 32,26 58,36" fill="#d9cfc0" stroke="#4b3a28" strokeWidth="1.5" />
      <rect x="16" y="20" width="4" height="16" fill="#5c3b24" />
      <rect x="44" y="20" width="4" height="16" fill="#5c3b24" />
      <polygon points="32,6 6,18 32,29 58,18" fill="#1d4b8f" stroke="#d4a038" strokeWidth="2.2" />
      <line x1="19" y1="12" x2="45" y2="23" stroke="rgba(186,230,253,0.7)" strokeWidth="1.4" />
      <line x1="45" y1="12" x2="19" y2="23" stroke="rgba(186,230,253,0.7)" strokeWidth="1.4" />
      <rect x="14" y="29" width="8" height="9" fill="#e6b35a" stroke="#5c3b24" strokeWidth="1.2" />
    </svg>
  );
}

function StonePathThumb() {
  return (
    <svg viewBox="0 0 64 56" className="h-14 w-14 drop-shadow-[0_3px_4px_rgba(0,0,0,0.35)]">
      <polygon points="32,46 6,31 32,16 58,31" fill="#bfb39e" stroke="#5a4936" strokeWidth="1.8" />
      <ellipse cx="22" cy="30" rx="8" ry="4" fill="#dfd6c7" stroke="#6e5c47" strokeWidth="1" />
      <ellipse cx="40" cy="28" rx="9" ry="4.5" fill="#e5dccb" stroke="#6e5c47" strokeWidth="1" />
      <ellipse cx="32" cy="38" rx="9" ry="4.2" fill="#d4cab8" stroke="#6e5c47" strokeWidth="1" />
    </svg>
  );
}

export default function KittaTownGamePage() {
  const [state, setState] = useState<GameSaveState>(() => createInitialGameState());
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('build');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [muted, setMuted] = useState(false);
  const [selectedBuildId, setSelectedBuildId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ gx: number; gy: number } | null>(null);
  const [movingFrom, setMovingFrom] = useState<{ gx: number; gy: number } | null>(null);
  const [sellMode, setSellMode] = useState(false);
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null);
  const [levelUpPopup, setLevelUpPopup] = useState<{ level: number; reward: number } | null>(null);
  const [offlinePopup, setOfflinePopup] = useState<{ coins: number; minutes: number } | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [orderStreak, setOrderStreak] = useState(0);
  const orderSeqRef = useRef(1);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [particles, setParticles] = useState<GameParticle[]>([]);
  const [flyingCoins, setFlyingCoins] = useState<FlyingCoin[]>([]);
  const [coinPop, setCoinPop] = useState(false);
  const [tick, setTick] = useState(0);

  const placeAnimsRef = useRef<Map<string, number>>(new Map());
  const coinTargetRef = useRef<HTMLDivElement | null>(null);
  const floatIdRef = useRef(1);
  const prevCoinsRef = useRef(state.coins);
  const prevLevelRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(GAME_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameSaveState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.tiles)) {
          const validTiles = parsed.tiles.filter((t) => t && BUILDING_MAP[t.buildingId]);
          const awaySec = Math.max(0, (Date.now() - (parsed.savedAt || Date.now())) / 1000);
          if (awaySec >= 60) {
            const cappedSec = Math.min(awaySec, 4 * 3600);
            let idleCoins = 0;
            for (const t of validTiles) {
              const def = BUILDING_MAP[t.buildingId];
              if (!def || def.cycleSeconds <= 0) continue;
              const cycles = Math.floor(cappedSec / def.cycleSeconds);
              if (cycles > 0) {
                idleCoins += getCycleIncome(def, t.level, 'kathmandu') * Math.min(cycles, 10);
              }
            }
            if (idleCoins > 0) {
              setOfflinePopup({ coins: idleCoins, minutes: Math.max(1, Math.floor(cappedSec / 60)) });
            }
          }
          prevLevelRef.current = getPlayerLevel(parsed.xp || 0);
          setState({
            ...parsed,
            districtId: 'kathmandu',
            tiles: validTiles,
            unlockedCharacters:
              Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
                ? parsed.unlockedCharacters
                : ['aarav_surveyor'],
            activeCharacters: Array.isArray(parsed.activeCharacters)
              ? parsed.activeCharacters
              : ['aarav_surveyor'],
            characterLevels:
              parsed.characterLevels && typeof parsed.characterLevels === 'object'
                ? parsed.characterLevels
                : { aarav_surveyor: 1 },
          });
        }
      }
    } catch {
      // ignore corrupted save
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(GAME_SAVE_KEY, JSON.stringify({ ...state, savedAt: Date.now() }));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  // Trigger coin counter pop bounce when resources increase
  useEffect(() => {
    if (state.coins > prevCoinsRef.current) {
      setCoinPop(true);
      const t = setTimeout(() => setCoinPop(false), 300);
      prevCoinsRef.current = state.coins;
      return () => clearTimeout(t);
    }
    prevCoinsRef.current = state.coins;
  }, [state.coins]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const pushFloat = useCallback((x: number, y: number, text: string, color = '#ffe8a3') => {
    const id = floatIdRef.current++;
    const now = Date.now();
    setFloatingTexts((prev) => [
      ...prev.filter((f) => now - f.createdAt < f.durationMs),
      { id, x, y, text, color, createdAt: now, durationMs: 1150 },
    ]);
  }, []);

  const spawnBurst = useCallback((gx: number, gy: number, kind: 'dust' | 'sparkle') => {
    const { sx, sy } = gridToIso(gx, gy);
    const now = Date.now();
    const count = kind === 'dust' ? 10 : 12;
    const next: GameParticle[] = [];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = kind === 'dust' ? 28 + Math.random() * 34 : 38 + Math.random() * 48;
      next.push({
        x: sx + (Math.random() - 0.5) * 14,
        y: sy + (kind === 'dust' ? 2 : -44),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6 - (kind === 'sparkle' ? 26 : 12),
        size: kind === 'dust' ? 4 + Math.random() * 3.5 : 3 + Math.random() * 2.5,
        color:
          kind === 'dust'
            ? i % 2 === 0
              ? 'rgba(232,216,184,0.85)'
              : 'rgba(196,172,136,0.75)'
            : i % 2 === 0
              ? '#ffe585'
              : '#ffffff',
        createdAt: now,
        durationMs: kind === 'dust' ? 520 : 620,
        kind,
      });
    }
    setParticles((prev) => [...prev.filter((p) => now - p.createdAt < p.durationMs), ...next]);
  }, []);

  const launchFlyingCoin = useCallback((startX: number, startY: number) => {
    const target = coinTargetRef.current?.getBoundingClientRect();
    // Aim strictly at the coin icon on the LEFT edge so the money numbers are never covered
    const tx = target ? target.left + 11 : 96;
    const ty = target ? target.top + target.height * 0.5 : 28;
    const id = floatIdRef.current++;
    const now = Date.now();
    setFlyingCoins((prev) => [
      ...prev.filter((c) => now - c.createdAt < c.durationMs),
      { id, startX, startY, targetX: tx, targetY: ty, createdAt: now, durationMs: 560 },
    ]);
    setTimeout(() => {
      setFlyingCoins((prev) => prev.filter((c) => c.id !== id));
    }, 600);
  }, []);

  const beauty = useMemo(
    () => Math.round(getTotalBeauty(state.tiles) * getSkinBeautyMultiplier(state.globalSkin)),
    [state.tiles, state.globalSkin]
  );
  const levelInfo = useMemo(() => getLevelProgress(state.xp), [state.xp]);
  const level = levelInfo.level;
  const district = DISTRICT_MAP[state.districtId];

  // Celebrate level-up with bonus coins & upgrade sound
  useEffect(() => {
    if (!hydrated) return;
    if (prevLevelRef.current === null) {
      prevLevelRef.current = level;
      return;
    }
    if (level > prevLevelRef.current) {
      const reward = getLevelRewardCoins(level);
      prevLevelRef.current = level;
      playUpgradeSound();
      setLevelUpPopup({ level, reward });
      setState((prev) => ({ ...prev, coins: prev.coins + reward }));
    }
  }, [level, hydrated]);

  const unlockedChars = useMemo(
    () => state.unlockedCharacters ?? ['aarav_surveyor'],
    [state.unlockedCharacters]
  );
  const activeChars = useMemo(
    () => state.activeCharacters ?? ['aarav_surveyor'],
    [state.activeCharacters]
  );
  const charLevels = useMemo(
    () => state.characterLevels ?? { aarav_surveyor: 1 },
    [state.characterLevels]
  );
  const heroMults = useMemo(
    () => getActiveHeroMultipliers(activeChars, charLevels),
    [activeChars, charLevels]
  );

  const power = useMemo(() => getTownPowerBalance(state.tiles), [state.tiles]);

  // Spawn & refresh live Customer Orders (also auto-replaces stale orders if building was sold!)
  useEffect(() => {
    if (!hydrated) return;
    const now = Date.now();
    const hasTargetBuilding = activeOrder
      ? state.tiles.some((t) => t.buildingId === activeOrder.buildingId)
      : false;
    if (!activeOrder || now >= activeOrder.expiresAt || !hasTargetBuilding) {
      if (activeOrder && now >= activeOrder.expiresAt && orderStreak > 0) {
        setOrderStreak(0);
      }
      const next = generateOrder(state.tiles, orderSeqRef.current++, now);
      setActiveOrder(next);
    }
  }, [hydrated, tick, activeOrder, orderStreak, state.tiles]);

  const calcEarned = useCallback(
    (buildingId: string, lv: number, tileObj?: { x: number; y: number }) => {
      const def = BUILDING_MAP[buildingId];
      if (!def) return 0;
      let amt = getCycleIncome(def, lv, state.districtId) * heroMults.allMult;
      if (def.category === 'shop') amt *= heroMults.shopMult;
      if (def.id === 'chiya_stall' || def.id === 'momo_shop') amt *= heroMults.stallMult;
      if (def.id === 'stupa' || def.id === 'orchard') amt *= heroMults.stupaOrchardMult;
      if (tileObj) {
        const syn = getTileSynergy(
          { x: tileObj.x, y: tileObj.y, buildingId, level: lv, lastCollectedAt: 0 },
          state.tiles
        );
        amt *= syn.mult;
      }
      if (power.bonusActive && def.category === 'shop') amt *= 1.15;
      amt *= getSkinIncomeMultiplier(state.globalSkin);
      return Math.round(amt);
    },
    [state.districtId, state.tiles, state.globalSkin, heroMults, power.bonusActive]
  );

  const advanceOrder = useCallback(
    (buildingId: string) => {
      setActiveOrder((prev) => {
        if (!prev || prev.buildingId !== buildingId) return prev;
        const nextProg = prev.progress + 1;
        if (nextProg >= prev.targetCount) {
          const streakMult = 1 + Math.min(orderStreak, 5) * 0.2;
          const bonusCoins = Math.round(prev.rewardCoins * streakMult);
          playUpgradeSound();
          setOrderStreak((s) => s + 1);
          setState((st) => ({
            ...st,
            coins: st.coins + bonusCoins,
            xp: st.xp + prev.rewardXp,
          }));
          pushFloat(6.5, 6.5, `ORDER +रू ${bonusCoins}!`, '#86f073');
          return null;
        }
        return { ...prev, progress: nextProg };
      });
    },
    [orderStreak, pushFloat]
  );

  const calcUpgradeCost = useCallback(
    (buildingId: string, lv: number) => {
      const def = BUILDING_MAP[buildingId];
      if (!def) return 0;
      return Math.max(10, Math.round(getUpgradeCost(def, lv) * (1 - heroMults.upgradeDiscount)));
    },
    [heroMults.upgradeDiscount]
  );

  const readyCount = useMemo(() => {
    void tick;
    return state.tiles.filter((t) => isTileReady(t, Date.now())).length;
  }, [state.tiles, tick]);

  const selectedTile = useMemo(() => {
    if (!selectedCell) return null;
    return state.tiles.find((t) => t.x === selectedCell.gx && t.y === selectedCell.gy) || null;
  }, [state.tiles, selectedCell]);

  const selectedDef = selectedTile ? BUILDING_MAP[selectedTile.buildingId] : null;

  const questProgress = useCallback(
    (q: QuestDef): number => {
      switch (q.metric) {
        case 'buildings':
          return state.tiles.filter((t) => {
            const d = BUILDING_MAP[t.buildingId];
            return d && d.category !== 'path' && d.category !== 'nature';
          }).length;
        case 'shops':
          return state.tiles.filter((t) => BUILDING_MAP[t.buildingId]?.category === 'shop').length;
        case 'upgrades':
          return state.totalUpgrades;
        case 'skins':
          return state.unlockedSkins.length;
        case 'beauty':
          return beauty;
        case 'collected':
          return state.totalCollected;
      }
    },
    [state.tiles, state.totalUpgrades, state.unlockedSkins.length, state.totalCollected, beauty]
  );

  const handleTileTap = useCallback(
    (gx: number, gy: number, screenX: number, screenY: number) => {
      const existing = state.tiles.find((t) => t.x === gx && t.y === gy);
      const now = Date.now();

      // Fast Sell / Clear mode (tap OR drag to remove old roads/buildings immediately!)
      if (sellMode) {
        if (!existing) {
          spawnBurst(gx, gy, 'dust');
          return;
        }
        const def = BUILDING_MAP[existing.buildingId];
        if (def && def.incomePerCycle > 0) {
          const earners = state.tiles.filter((t) => (BUILDING_MAP[t.buildingId]?.incomePerCycle || 0) > 0).length;
          if (earners <= 1) {
            pushFloat(gx, gy, 'Keep 1 earner!', '#ff8b7d');
            return;
          }
        }
        const refund = def ? getBuildingRefund(def, state.tiles) : 0;
        playTapSound();
        spawnBurst(gx, gy, 'dust');
        setState((prev) => ({
          ...prev,
          coins: prev.coins + refund,
          tiles: prev.tiles.filter((t) => !(t.x === gx && t.y === gy)),
        }));
        if (refund > 0) pushFloat(gx, gy, `+रू ${refund}`, '#ffe27a');
        setSelectedCell(null);
        return;
      }

      // Move-building placement mode
      if (movingFrom) {
        if (existing && !(existing.x === movingFrom.gx && existing.y === movingFrom.gy)) {
          pushFloat(gx, gy, 'Occupied', '#ff8b7d');
          return;
        }
        placeAnimsRef.current.set(`${gx},${gy}`, now);
        playPlaceSound();
        spawnBurst(gx, gy, 'dust');
        setState((prev) => ({
          ...prev,
          tiles: prev.tiles.map((t) =>
            t.x === movingFrom.gx && t.y === movingFrom.gy ? { ...t, x: gx, y: gy } : t
          ),
        }));
        setMovingFrom(null);
        setSelectedCell({ gx, gy });
        setSelectedHeroId(null);
        return;
      }

      // ALWAYS collect ready रू coins first — even if Stone Path or another build tool is active!
      if (existing && !sellMode && !movingFrom) {
        const def = BUILDING_MAP[existing.buildingId];
        if (def && isTileReady(existing, now)) {
          placeAnimsRef.current.set(`${gx},${gy}`, now);
          const earned = calcEarned(existing.buildingId, existing.level, existing);
          setState((prev) => ({
            ...prev,
            coins: prev.coins + earned,
            xp: prev.xp + 8,
            totalCollected: prev.totalCollected + 1,
            tiles: prev.tiles.map((t) =>
              t.x === gx && t.y === gy ? { ...t, lastCollectedAt: now } : t
            ),
          }));
          advanceOrder(existing.buildingId);
          playCoinSound();
          spawnBurst(gx, gy, 'sparkle');
          launchFlyingCoin(screenX, screenY);
          pushFloat(gx, gy, `+रू ${earned}`, '#ffe585');
          setSelectedHeroId(null);
          setSelectedCell({ gx, gy });
          return;
        }
      }

      if (existing && !selectedBuildId) {
        // Satisfying bounce on every building tap
        placeAnimsRef.current.set(`${gx},${gy}`, now);
        playTapSound();
        setSelectedHeroId(null);
        setSelectedCell({ gx, gy });
        return;
      }

      if (selectedBuildId) {
        if (existing) {
          // Clicking a real building exits road/build mode cleanly instead of getting stuck!
          if (existing.buildingId !== 'path_stone') {
            setSelectedBuildId(null);
            placeAnimsRef.current.set(`${gx},${gy}`, now);
            playTapSound();
            setSelectedHeroId(null);
            setSelectedCell({ gx, gy });
            return;
          }
          return;
        }
        const def = BUILDING_MAP[selectedBuildId];
        if (!def) return;
        const dynamicCost = getBuildingCost(def, state.tiles);
        if (state.coins < dynamicCost) {
          pushFloat(gx, gy, `Need रू ${dynamicCost}`, '#ff8b7d');
          return;
        }
        placeAnimsRef.current.set(`${gx},${gy}`, now);
        playPlaceSound();
        spawnBurst(gx, gy, 'dust');
        setState((prev) => ({
          ...prev,
          coins: prev.coins - dynamicCost,
          xp: prev.xp + def.xp,
          tiles: [
            ...prev.tiles,
            { x: gx, y: gy, buildingId: def.id, level: 1, lastCollectedAt: now },
          ],
        }));
        pushFloat(gx, gy, `+${def.xp} XP`, '#86e05c');
        setSelectedHeroId(null);
        setSelectedCell({ gx, gy });
        return;
      }

      // Make clicks on open grass feel alive & responsive!
      playTapSound();
      spawnBurst(gx, gy, 'dust');
      setSelectedHeroId(null);
      setSelectedCell(null);
    },
    [
      state.tiles,
      state.coins,
      selectedBuildId,
      movingFrom,
      sellMode,
      calcEarned,
      pushFloat,
      spawnBurst,
      launchFlyingCoin,
    ]
  );

  const handleDragMoveDrop = useCallback(
    (fromX: number, fromY: number, toX: number, toY: number) => {
      if (fromX === toX && fromY === toY) return;
      const moving = state.tiles.find((t) => t.x === fromX && t.y === fromY);
      if (!moving) return;
      const occupied = state.tiles.some((t) => t.x === toX && t.y === toY);
      if (occupied) {
        pushFloat(toX, toY, 'Occupied', '#ff8b7d');
        return;
      }
      placeAnimsRef.current.set(`${toX},${toY}`, Date.now());
      playPlaceSound();
      spawnBurst(toX, toY, 'dust');
      setState((prev) => ({
        ...prev,
        tiles: prev.tiles.map((t) =>
          t.x === fromX && t.y === fromY ? { ...t, x: toX, y: toY } : t
        ),
      }));
      setSelectedCell({ gx: toX, gy: toY });
      setMovingFrom(null);
    },
    [state.tiles, pushFloat, spawnBurst]
  );

  const handleCollectAll = () => {
    const now = Date.now();
    let totalEarned = 0;
    let collected = 0;
    const nextTiles = state.tiles.map((t) => {
      const def = BUILDING_MAP[t.buildingId];
      if (def && isTileReady(t, now)) {
        const amt = calcEarned(t.buildingId, t.level, t);
        totalEarned += amt;
        collected++;
        advanceOrder(t.buildingId);
        spawnBurst(t.x, t.y, 'sparkle');
        pushFloat(t.x, t.y, `+रू ${amt}`, '#ffe585');
        return { ...t, lastCollectedAt: now };
      }
      return t;
    });
    if (collected === 0) return;
    playCoinSound();
    launchFlyingCoin(window.innerWidth * 0.5, window.innerHeight * 0.48);
    setState((prev) => ({
      ...prev,
      coins: prev.coins + totalEarned,
      xp: prev.xp + collected * 6,
      totalCollected: prev.totalCollected + collected,
      tiles: nextTiles,
    }));
  };

  const handleUpgrade = () => {
    if (!selectedTile || !selectedDef || !selectedDef.upgradable) return;
    if (selectedTile.level >= selectedDef.maxLevel) return;
    const cost = calcUpgradeCost(selectedTile.buildingId, selectedTile.level);
    if (state.coins < cost) {
      pushFloat(selectedTile.x, selectedTile.y, `Need रू ${cost}`, '#ff8b7d');
      return;
    }
    placeAnimsRef.current.set(`${selectedTile.x},${selectedTile.y}`, Date.now());
    playUpgradeSound();
    spawnBurst(selectedTile.x, selectedTile.y, 'sparkle');
    setState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      xp: prev.xp + 25 * selectedTile.level,
      totalUpgrades: prev.totalUpgrades + 1,
      tiles: prev.tiles.map((t) =>
        t.x === selectedTile.x && t.y === selectedTile.y
          ? { ...t, level: t.level + 1, lastCollectedAt: Date.now() - selectedDef.cycleSeconds * 1000 }
          : t
      ),
    }));
    pushFloat(selectedTile.x, selectedTile.y, `LV ${selectedTile.level + 1}!`, '#86e05c');
  };

  const handleRemove = () => {
    if (!selectedTile || !selectedDef) return;
    if (selectedDef.incomePerCycle > 0) {
      const earners = state.tiles.filter((t) => (BUILDING_MAP[t.buildingId]?.incomePerCycle || 0) > 0).length;
      if (earners <= 1) {
        pushFloat(selectedTile.x, selectedTile.y, 'Keep 1 earner!', '#ff8b7d');
        return;
      }
    }
    const refund = getBuildingRefund(selectedDef, state.tiles);
    playTapSound();
    spawnBurst(selectedTile.x, selectedTile.y, 'dust');
    setState((prev) => ({
      ...prev,
      coins: prev.coins + refund,
      tiles: prev.tiles.filter((t) => !(t.x === selectedTile.x && t.y === selectedTile.y)),
    }));
    pushFloat(selectedTile.x, selectedTile.y, `+रू ${refund}`, '#ffe27a');
    setSelectedCell(null);
  };

  const handleHeroUnlockOrToggle = (heroId: string) => {
    const def = CHARACTER_MAP[heroId];
    if (!def) return;
    if (unlockedChars.includes(heroId)) {
      playTapSound();
      const isDeployed = activeChars.includes(heroId);
      setState((prev) => ({
        ...prev,
        activeCharacters: isDeployed
          ? (prev.activeCharacters ?? []).filter((id) => id !== heroId)
          : [...(prev.activeCharacters ?? []), heroId],
      }));
      return;
    }
    if (level < def.unlockLevel) return;
    if (state.coins < def.unlockCost) return;
    playUpgradeSound();
    setState((prev) => ({
      ...prev,
      coins: prev.coins - def.unlockCost,
      xp: prev.xp + 60,
      unlockedCharacters: [...(prev.unlockedCharacters ?? ['aarav_surveyor']), heroId],
      activeCharacters: [...(prev.activeCharacters ?? ['aarav_surveyor']), heroId],
      characterLevels: { ...(prev.characterLevels ?? { aarav_surveyor: 1 }), [heroId]: 1 },
    }));
  };

  const handleHeroUpgrade = (heroId: string) => {
    const def = CHARACTER_MAP[heroId];
    if (!def || !unlockedChars.includes(heroId)) return;
    const lv = charLevels[heroId] || 1;
    if (lv >= def.maxLevel) return;
    const cost = getCharacterUpgradeCost(def, lv);
    if (state.coins < cost) return;
    playUpgradeSound();
    setState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      xp: prev.xp + 35 * lv,
      characterLevels: { ...(prev.characterLevels ?? { aarav_surveyor: 1 }), [heroId]: lv + 1 },
    }));
  };

  const handleTileSkin = (skinId: SkinId) => {
    if (!selectedTile || !state.unlockedSkins.includes(skinId)) return;
    playTapSound();
    setState((prev) => ({
      ...prev,
      tiles: prev.tiles.map((t) =>
        t.x === selectedTile.x && t.y === selectedTile.y ? { ...t, skinId } : t
      ),
    }));
  };

  const handleSkinAction = (skinId: SkinId) => {
    const skin = SKIN_MAP[skinId];
    if (state.unlockedSkins.includes(skinId)) {
      playTapSound();
      setState((prev) => ({ ...prev, globalSkin: skinId }));
      return;
    }
    if (state.coins < skin.unlockCost) return;
    playUpgradeSound();
    setState((prev) => ({
      ...prev,
      coins: prev.coins - skin.unlockCost,
      unlockedSkins: [...prev.unlockedSkins, skinId],
      globalSkin: skinId,
    }));
  };

  const handleClaimQuest = (q: QuestDef) => {
    if (state.claimedQuests.includes(q.id) || questProgress(q) < q.target) return;
    playUpgradeSound();
    launchFlyingCoin(window.innerWidth * 0.5, window.innerHeight * 0.78);
    setState((prev) => ({
      ...prev,
      coins: prev.coins + q.rewardCoins,
      xp: prev.xp + 40,
      claimedQuests: [...prev.claimedQuests, q.id],
    }));
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setGameMuted(next);
  };

  const handleReset = () => {
    if (!window.confirm('Reset your KittaTown plot back to the starter layout?')) return;
    setState(createInitialGameState());
    setSelectedCell(null);
    setSelectedBuildId(null);
  };

  const claimableQuests = QUESTS.filter(
    (q) => !state.claimedQuests.includes(q.id) && questProgress(q) >= q.target
  ).length;

  return (
    <main className="relative h-[100svh] w-screen overflow-hidden overscroll-none bg-[#1f4f6e] text-white font-sans select-none">
      {/* 2.5D Isometric Canvas */}
      <div className="fixed inset-0 z-0">
        <KittaTownCanvas
          districtId={state.districtId}
          globalSkin={state.globalSkin}
          tiles={state.tiles}
          activeCharacters={activeChars}
          characterLevels={charLevels}
          placeAnims={placeAnimsRef.current}
          particles={particles}
          selectedCell={selectedCell}
          selectedBuildId={selectedBuildId}
          isMovingBuilding={Boolean(movingFrom)}
          isSellMode={sellMode}
          floatingTexts={floatingTexts}
          onTileTap={handleTileTap}
          onDragMoveDrop={handleDragMoveDrop}
          onHeroTap={(heroId) => {
            playTapSound();
            setSelectedCell(null);
            setSelectedHeroId(heroId);
          }}
        />
      </div>

      {/* Flying Coin Arc Overlay — glides UNDER the HUD (z-30) from tap point to the coin icon */}
      {flyingCoins.map((c) => {
        const dx = c.targetX - c.startX;
        const dy = c.targetY - c.startY;
        return (
          <span
            key={c.id}
            className="pointer-events-none fixed z-30 coc-flying-coin"
            style={{
              left: c.startX,
              top: c.startY,
              ['--dx' as string]: `${dx}px`,
              ['--dy' as string]: `${dy}px`,
            }}
          >
            <RupeeBadge size={20} />
          </span>
        );
      })}

      {/* Top CoC Resource Bar — crisp single-row layout on 360px+ phones */}
      <header className="fixed top-0 inset-x-0 z-40 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Link
            href="/"
            className="coc-btn-wood rounded-xl px-2 sm:px-2.5 py-1.5 sm:py-2 shrink-0 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#fff4d6] coc-outline-sm"
            aria-label="Back to home"
          >
            <ArrowLeft size={14} strokeWidth={3} />
            <span className="hidden sm:inline">Home</span>
          </Link>

          {/* Level Badge + Chunky Resource Counter */}
          <div className="coc-stone-bar rounded-2xl px-2 sm:px-2.5 py-1 sm:py-1.5 flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div
              className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 rounded-lg border-2 border-[#1b3d0e] bg-gradient-to-b from-[#60a5fa] to-[#1d4ed8] flex flex-col items-center justify-center shadow-inner leading-none overflow-hidden relative"
              title={`XP: ${levelInfo.current}/${levelInfo.needed}`}
            >
              <span className="text-[6.5px] sm:text-[7px] font-black uppercase text-blue-100">LV</span>
              <span className="text-[11px] sm:text-xs font-black text-white coc-outline-sm tabular-nums">{level}</span>
              <span className="absolute bottom-0 inset-x-0 h-1 bg-black/45">
                <span
                  className="block h-full bg-[#ffe27a] transition-all duration-300"
                  style={{ width: `${levelInfo.pct}%` }}
                />
              </span>
            </div>

            <div
              ref={coinTargetRef}
              className={`flex items-center gap-1 sm:gap-1.5 pr-0.5 sm:pr-1 whitespace-nowrap ${coinPop ? 'animate-coc-pop' : ''}`}
            >
              <RupeeBadge size={18} />
              <span className="text-[13px] sm:text-base font-black text-[#ffe680] coc-outline tabular-nums tracking-tight">
                {state.coins.toLocaleString()}
              </span>
            </div>

            <div
              className="hidden sm:flex items-center gap-1 pl-2 border-l-2 border-white/15"
              title={`Power: ${power.produced} produced / ${power.used} used`}
            >
              <span className={`text-xs font-black coc-outline-sm tabular-nums ${power.bonusActive ? 'text-[#fde047]' : power.balance < 0 ? 'text-[#fca5a5]' : 'text-[#e5e7eb]'}`}>
                ⚡ {power.balance >= 0 ? `+${power.balance}` : power.balance}
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-1 pl-2 border-l-2 border-white/15">
              <Sparkles size={14} className="text-[#86e05c]" />
              <span className="text-xs font-black text-[#c7f5ab] coc-outline-sm tabular-nums">
                {beauty}
              </span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 shrink-0">
          {readyCount > 0 ? (
            <button
              type="button"
              onClick={handleCollectAll}
              className="coc-btn-gold rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 inline-flex items-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs font-black uppercase tracking-wide text-[#3c2208] animate-coc-bubble whitespace-nowrap"
            >
              <RupeeBadge size={16} />
              <span className="hidden sm:inline">Collect</span>
              <span className="tabular-nums">{readyCount}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setSellMode((v) => !v);
              setSelectedBuildId(null);
              setMovingFrom(null);
              setSelectedCell(null);
            }}
            className={`${sellMode ? 'coc-btn-red ring-2 ring-[#ffe27a]' : 'coc-btn-wood'} rounded-xl p-1.5 sm:p-2 shrink-0 text-[#fff4d6]`}
            title={sellMode ? 'Exit sell/clear mode' : 'Fast sell/clear tool (tap or drag)'}
            aria-label="Toggle sell mode"
          >
            <Trash2 size={14} />
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="coc-btn-wood rounded-xl p-1.5 sm:p-2 shrink-0 text-[#fff4d6]"
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
            aria-label={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="coc-btn-wood rounded-xl p-1.5 sm:p-2 shrink-0 text-[#ffd4cf]"
            title="Reset plot"
            aria-label="Reset plot"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      {/* Active Customer Order Pill — hides on narrow screens when drawer/inspector open so zero overlap */}
      {activeOrder && !selectedBuildId && !movingFrom && !sellMode && !selectedTile && !selectedHeroId ? (() => {
        const remSec = Math.max(0, Math.ceil((activeOrder.expiresAt - Date.now()) / 1000));
        const pct = Math.min(100, (activeOrder.progress / activeOrder.targetCount) * 100);
        return (
          <div className="fixed top-14 sm:top-16 left-2 sm:left-5 z-30 w-[min(220px,calc(100vw-1rem))] coc-wood-panel rounded-xl px-3 py-2 space-y-1.5 pointer-events-auto">
            <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase">
              <span className="text-[#ffe27a] coc-outline-sm truncate">
                {activeOrder.customerName} · {activeOrder.itemLabel}
              </span>
              <span className="text-[#f3e3c2]/90 tabular-nums shrink-0">{remSec}s</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] font-black">
              <span className="text-white coc-outline-sm tabular-nums">
                {activeOrder.progress}/{activeOrder.targetCount}
              </span>
              <span className="text-[#86f073] coc-outline-sm">
                +रू {activeOrder.rewardCoins}{orderStreak > 0 ? ` · ${orderStreak}×` : ''}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
              <div className="h-full bg-[#86e05c] transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })() : null}

      {/* Selected Building Inspector */}
      {selectedTile && selectedDef && !selectedBuildId ? (
        <aside className="fixed top-14 sm:top-16 right-2 left-2 sm:left-auto sm:right-5 z-40 sm:w-[258px] coc-wood-panel rounded-2xl p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-[#ffe27a] coc-outline-sm">
                {selectedDef.nepaliTag} · LV {selectedTile.level}
              </p>
              <h2 className="text-base font-black text-white coc-outline leading-tight">
                {selectedDef.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="coc-btn-red rounded-lg p-1 text-white"
              aria-label="Close inspector"
            >
              <X size={13} strokeWidth={3} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-black/40 px-2.5 py-1.5 text-xs font-black">
            {selectedDef.incomePerCycle > 0 ? (
              <span className="inline-flex items-center gap-1 text-[#ffe680] coc-outline-sm">
                <RupeeBadge size={16} />
                {calcEarned(selectedTile.buildingId, selectedTile.level)}/{selectedDef.cycleSeconds}s
              </span>
            ) : (
              <span className="text-[#c7f5ab] text-[11px]">Decor</span>
            )}
            <span className="text-[#86e05c] coc-outline-sm">
              +{selectedDef.beauty * selectedTile.level} ★
            </span>
          </div>

          {selectedDef.incomePerCycle > 0 ? (() => {
            const syn = getTileSynergy(selectedTile, state.tiles);
            return (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#f3e3c2]/90 px-0.5 tabular-nums">
                  <span>
                    ~रू {Math.round((calcEarned(selectedTile.buildingId, selectedTile.level, selectedTile) * 60) / selectedDef.cycleSeconds)}/min
                  </span>
                  <span>
                    {isTileReady(selectedTile, Date.now())
                      ? 'Ready to collect!'
                      : `Next in ${Math.max(1, Math.ceil((selectedDef.cycleSeconds * 1000 - (Date.now() - selectedTile.lastCollectedAt)) / 1000))}s`}
                  </span>
                </div>
                {syn.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {syn.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                          tag.includes('-')
                            ? 'bg-red-900/60 text-red-200 border border-red-400/40'
                            : 'bg-emerald-950/60 text-[#86f073] border border-[#86f073]/35'
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })() : null}

          {state.unlockedSkins.length > 1 ? (
            <div className="flex items-center gap-1.5">
              {state.unlockedSkins.map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => handleTileSkin(sid)}
                  className={`h-6 w-6 rounded-lg border-2 transition-transform ${
                    (selectedTile.skinId || state.globalSkin) === sid
                      ? 'border-[#ffe27a] scale-110'
                      : 'border-[#26150a]'
                  }`}
                  style={{ background: SKIN_MAP[sid].previewBg }}
                  title={SKIN_MAP[sid].name}
                  aria-label={`Apply ${SKIN_MAP[sid].name} skin`}
                />
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            {selectedDef.upgradable && selectedTile.level < selectedDef.maxLevel ? (
              <button
                type="button"
                onClick={handleUpgrade}
                className="coc-btn-green flex-1 rounded-xl px-2.5 py-2 inline-flex items-center justify-center gap-1.5 text-[11px] font-black uppercase text-white coc-outline-sm"
              >
                <ArrowUpCircle size={14} strokeWidth={2.5} />
                <span>रू {calcUpgradeCost(selectedTile.buildingId, selectedTile.level)}</span>
              </button>
            ) : selectedDef.upgradable ? (
              <span className="flex-1 text-center text-xs font-black uppercase text-[#ffe27a] coc-outline-sm">
                MAX LV
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSelectedBuildId(null);
                setSellMode(false);
                setMovingFrom({ gx: selectedTile.x, gy: selectedTile.y });
              }}
              className="coc-btn-wood rounded-xl px-2.5 py-2 inline-flex items-center gap-1 text-[10.5px] font-black uppercase text-[#ffe680]"
              title="Move building"
              aria-label="Move building"
            >
              <Move size={13} strokeWidth={2.5} />
              <span>Move</span>
            </button>

            <button
              type="button"
              onClick={handleRemove}
              className="coc-btn-red rounded-xl px-2.5 py-2 inline-flex items-center gap-1 text-[10.5px] font-black uppercase text-white"
              title="Remove for 50% refund"
              aria-label="Remove building"
            >
              <Trash2 size={13} strokeWidth={2.5} />
              <span>Sell</span>
            </button>
          </div>
        </aside>
      ) : null}

      {/* Hero Quick Card (when tapping a hero walking on the map!) */}
      {selectedHeroId && CHARACTER_MAP[selectedHeroId] && !selectedBuildId && !movingFrom ? (() => {
        const hero = CHARACTER_MAP[selectedHeroId];
        const lv = charLevels[hero.id] || 1;
        const upgCost = getCharacterUpgradeCost(hero, lv);
        const canUpg = state.coins >= upgCost && lv < hero.maxLevel;
        return (
          <aside className="fixed top-14 sm:top-16 right-2 left-2 sm:left-auto sm:right-5 z-40 sm:w-[248px] coc-wood-panel rounded-2xl p-3 space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-12 shrink-0">
                <HeroCardPortrait hero={hero} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#ffe27a] coc-outline-sm">
                  {hero.nepaliTitle} · LV {lv}
                </p>
                <h2 className="text-sm font-black text-white coc-outline truncate">{hero.name}</h2>
                <p className="text-[10px] font-bold text-[#86e05c] truncate">{hero.perkLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHeroId(null)}
                className="coc-btn-red rounded-lg p-1 text-white self-start"
                aria-label="Close hero card"
              >
                <X size={13} strokeWidth={3} />
              </button>
            </div>
            {lv < hero.maxLevel ? (
              <button
                type="button"
                disabled={!canUpg}
                onClick={() => handleHeroUpgrade(hero.id)}
                className={`w-full rounded-xl px-3 py-1.5 text-[11px] font-black uppercase ${
                  canUpg ? 'coc-btn-gold text-[#3c2208]' : 'bg-black/35 border border-white/15 text-white/40 cursor-not-allowed'
                }`}
              >
                Upgrade ↑ रू {upgCost}
              </button>
            ) : (
              <p className="text-center text-[10px] font-black uppercase text-[#ffe27a]">Max Level</p>
            )}
          </aside>
        );
      })() : null}

      {/* Level-Up Celebration Modal */}
      {levelUpPopup ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="coc-wood-panel rounded-3xl p-5 w-full max-w-[290px] text-center space-y-3 animate-coc-pop">
            <p className="text-[11px] font-black uppercase tracking-widest text-[#ffe27a] coc-outline-sm">
              Level Up!
            </p>
            <div className="mx-auto h-14 w-14 rounded-2xl border-2 border-[#1b3d0e] bg-gradient-to-b from-[#60a5fa] to-[#1d4ed8] flex items-center justify-center text-2xl font-black text-white coc-outline shadow-lg">
              {levelUpPopup.level}
            </div>
            <p className="text-xs font-bold text-[#f3e3c2]">
              Your Kathmandu town reached Level {levelUpPopup.level}!
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/35 px-3 py-1.5 text-sm font-black text-[#ffe680] coc-outline-sm">
              <RupeeBadge size={18} />
              +{levelUpPopup.reward.toLocaleString()} Bonus
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLevelUpPopup(null);
              }}
              className="coc-btn-gold w-full rounded-xl py-2 text-xs font-black uppercase text-[#3c2208]"
            >
              Awesome!
            </button>
          </div>
        </div>
      ) : null}

      {/* Offline Earnings Welcome-Back Modal */}
      {offlinePopup ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="coc-wood-panel rounded-3xl p-5 w-full max-w-[290px] text-center space-y-3">
            <p className="text-[11px] font-black uppercase tracking-widest text-[#86e05c] coc-outline-sm">
              Welcome Back!
            </p>
            <p className="text-xs font-bold text-[#f3e3c2]">
              While you were away for {offlinePopup.minutes}m, your shops earned:
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/35 px-3.5 py-2 text-base font-black text-[#ffe680] coc-outline-sm">
              <RupeeBadge size={20} />
              +{offlinePopup.coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={() => {
                playCoinSound();
                setState((prev) => ({ ...prev, coins: prev.coins + offlinePopup.coins }));
                setOfflinePopup(null);
              }}
              className="coc-btn-green w-full rounded-xl py-2 text-xs font-black uppercase text-white coc-outline-sm"
            >
              Claim Earnings
            </button>
          </div>
        </div>
      ) : null}

      {/* Bottom Chunky Wood-Framed Build Dock */}
      <section className="fixed bottom-0 inset-x-0 z-40 px-2 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">
        <div className="mx-auto max-w-5xl pointer-events-auto">
          {/* Compact placement / move / sell indicator tucked above the dock so the town stays clear */}
          {sellMode ? (
            <div className="flex justify-center mb-1.5">
              <button
                type="button"
                onClick={() => setSellMode(false)}
                className="coc-btn-red rounded-full px-3 py-0.5 inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-white shadow-md"
              >
                <span>Sell Mode: tap or drag to clear (50% refund)</span>
                <X size={12} strokeWidth={3} />
              </button>
            </div>
          ) : movingFrom ? (
            <div className="flex justify-center mb-1.5">
              <button
                type="button"
                onClick={() => setMovingFrom(null)}
                className="coc-btn-gold rounded-full px-3 py-0.5 inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-[#3c2208] shadow-md"
              >
                <span>Tap open grass to move building</span>
                <X size={12} strokeWidth={3} />
              </button>
            </div>
          ) : selectedBuildId ? (
            <div className="flex justify-center mb-1.5">
              <button
                type="button"
                onClick={() => setSelectedBuildId(null)}
                className="coc-btn-gold rounded-full px-3 py-0.5 inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-[#3c2208] shadow-md"
              >
                <span>
                  {selectedBuildId === 'path_stone'
                    ? 'Drag grass to paint Stone Path'
                    : `Placing: ${BUILDING_MAP[selectedBuildId]?.name}`}
                </span>
                <X size={12} strokeWidth={3} />
              </button>
            </div>
          ) : null}

          {/* Tactile Tab Buttons — equal 5-column bar on phones, centered row on desktop */}
          <div className="grid grid-cols-5 sm:flex sm:items-center sm:justify-center gap-1 sm:gap-2 mb-1.5">
            {(
              [
                { id: 'build', label: 'Build', icon: Hammer },
                { id: 'heroes', label: 'Heroes', icon: Users, badge: activeChars.length },
                { id: 'skins', label: 'Skins', icon: Palette },
                { id: 'quests', label: 'Quests', icon: Trophy, badge: claimableQuests },
                { id: 'districts', label: district.name, icon: MapPin },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = drawerOpen && tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    if (active) setDrawerOpen(false);
                    else {
                      setTab(item.id);
                      setDrawerOpen(true);
                    }
                  }}
                  className={`relative inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-xl px-1 sm:px-3.5 py-1.5 text-[8.5px] sm:text-xs font-black uppercase tracking-tight sm:tracking-wide min-w-0 ${
                    active ? 'coc-btn-gold text-[#3c2208]' : 'coc-btn-wood text-[#fff4d6] coc-outline-sm'
                  }`}
                >
                  <Icon size={13} strokeWidth={2.5} className="shrink-0" />
                  <span className="truncate max-w-full">{item.label}</span>
                  {'badge' in item && item.badge ? (
                    <span className="absolute -top-1.5 -right-1 sm:static sm:ml-0.5 rounded-full border border-[#3c100b] bg-[#e03e2d] px-1 sm:px-1.5 text-[8px] sm:text-[9px] font-black text-white shadow leading-tight">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Readable, roomy drawer panel with explicit header & visible custom scrollbar */}
          {drawerOpen ? (
            <div className="coc-wood-panel rounded-2xl overflow-hidden flex flex-col max-h-[46svh] sm:max-h-[42svh]">
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-b-2 border-[#26150a]/80 bg-black/25 shrink-0">
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#ffe27a] coc-outline-sm truncate">
                  {tab === 'build'
                    ? 'Build Structures'
                    : tab === 'heroes'
                      ? `Valley Heroes (${unlockedChars.length}/${CHARACTERS.length})`
                      : tab === 'skins'
                        ? 'Town Skins & Perks'
                        : tab === 'quests'
                          ? `Quests (${state.claimedQuests.length}/${QUESTS.length})`
                          : 'Valley Districts'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setDrawerOpen(false);
                  }}
                  className="coc-btn-red rounded-lg p-1 text-white shrink-0"
                  aria-label="Close panel"
                >
                  <X size={13} strokeWidth={3} />
                </button>
              </div>

              <div className="p-2.5 sm:p-3 overflow-y-auto overscroll-contain coc-scroll">
                {tab === 'build' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
                    {BUILDINGS.map((b) => {
                      const selected = selectedBuildId === b.id;
                      const reqLv = b.unlockLevel ?? 1;
                      const lockedByLv = level < reqLv;
                      const dynamicCost = getBuildingCost(b, state.tiles);
                      const canAfford = state.coins >= dynamicCost;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          disabled={lockedByLv}
                          onClick={() => {
                            if (lockedByLv) return;
                            playTapSound();
                            setSellMode(false);
                            setSelectedBuildId(selected ? null : b.id);
                          }}
                          className={`relative w-full min-w-0 rounded-xl p-2 sm:p-2.5 text-left flex items-center gap-2.5 ${
                            selected ? 'coc-card-active' : 'coc-card'
                          } ${lockedByLv ? 'opacity-60 grayscale-[0.5] cursor-not-allowed' : !canAfford && !selected ? 'opacity-75' : ''}`}
                        >
                          <div className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-lg bg-[#2d1a0d]/10 flex items-center justify-center">
                            {b.id === 'solar_grid' ? (
                              <SolarThumb />
                            ) : b.id === 'path_stone' ? (
                              <StonePathThumb />
                            ) : (
                              // eslint-disable-next-line @next/next/img-element
                              <img
                                src={`/game/buildings/${b.id}.png`}
                                alt={b.name}
                                loading="lazy"
                                decoding="async"
                                className="h-11 w-11 sm:h-12 sm:w-12 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.4)]"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs sm:text-[13px] font-black text-[#26150a] truncate leading-tight">
                                {b.name}
                              </p>
                              {lockedByLv ? (
                                <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-[#26150a] px-1.5 py-0.5 text-[9px] font-black text-[#ffe680]">
                                  <Lock size={9} />
                                  LV{reqLv}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-[10.5px] sm:text-[11px] font-extrabold text-[#235d15] mt-0.5 truncate">
                              {b.incomePerCycle > 0
                                ? `रू ${b.incomePerCycle}/${b.cycleSeconds}s`
                                : `+${b.beauty} beauty`}
                              {b.energyDelta ? ` · ⚡${b.energyDelta > 0 ? `+${b.energyDelta}` : b.energyDelta}` : ''}
                            </p>
                            <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#3c2208] px-2 py-0.5 text-[11px] font-black text-[#ffe680]">
                              रू {dynamicCost.toLocaleString()}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {tab === 'heroes' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {CHARACTERS.map((hero) => {
                      const unlocked = unlockedChars.includes(hero.id);
                      const deployed = activeChars.includes(hero.id);
                      const lv = charLevels[hero.id] || 1;
                      const upgCost = getCharacterUpgradeCost(hero, lv);
                      const rarity = RARITY_STYLE[hero.rarity];
                      const lvLocked = !unlocked && level < hero.unlockLevel;
                      const canBuy = !lvLocked && state.coins >= hero.unlockCost;
                      const canUpg = state.coins >= upgCost && lv < hero.maxLevel;
                      return (
                        <div
                          key={hero.id}
                          className={`w-full min-w-0 rounded-2xl border-[2.5px] bg-gradient-to-b p-2.5 flex flex-col gap-2 shadow-[0_4px_0_#1a0f08] ${rarity.border} ${rarity.bg} ${lvLocked ? 'opacity-80 grayscale-[0.25]' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wider ${rarity.badge}`}>
                              {rarity.label}
                            </span>
                            <span className="text-[11px] font-black text-[#ffe680] coc-outline-sm">
                              {unlocked ? `LV ${lv}` : lvLocked ? `REQ LV ${hero.unlockLevel}` : `रू ${hero.unlockCost.toLocaleString()}`}
                            </span>
                          </div>

                          <HeroCardPortrait hero={hero} />

                          <div className="text-center">
                            <p className="text-sm font-black text-white coc-outline-sm leading-tight">
                              {hero.name}
                            </p>
                            <p className="text-[10.5px] font-bold text-[#f3e3c2]/90">
                              {hero.nepaliTitle} · {hero.role}
                            </p>
                          </div>

                          <div className="rounded-lg bg-black/45 border border-white/15 px-2 py-1 text-center text-[10.5px] font-black text-[#86f073]">
                            {hero.perkLabel}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleHeroUnlockOrToggle(hero.id)}
                              disabled={!unlocked && !canBuy}
                              className={`flex-1 rounded-lg px-2 py-1.5 text-[10.5px] font-black uppercase ${
                                !unlocked
                                  ? canBuy
                                    ? 'coc-btn-gold text-[#3c2208]'
                                    : 'bg-black/40 border border-white/15 text-white/50 cursor-not-allowed'
                                  : deployed
                                    ? 'coc-btn-green text-white coc-outline-sm'
                                    : 'coc-btn-wood text-[#fff4d6] coc-outline-sm'
                              }`}
                            >
                              {!unlocked
                                ? lvLocked
                                  ? `🔒 LV ${hero.unlockLevel}`
                                  : `रू ${hero.unlockCost.toLocaleString()}`
                                : deployed
                                  ? 'Active ✓'
                                  : 'Deploy'}
                            </button>

                            {unlocked && lv < hero.maxLevel ? (
                              <button
                                type="button"
                                onClick={() => handleHeroUpgrade(hero.id)}
                                disabled={!canUpg}
                                className={`rounded-lg px-2 py-1.5 text-[10.5px] font-black uppercase ${
                                  canUpg
                                    ? 'coc-btn-gold text-[#3c2208]'
                                    : 'bg-black/40 border border-white/15 text-white/40 cursor-not-allowed'
                                }`}
                              >
                                ↑{upgCost.toLocaleString()}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {tab === 'skins' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {SKINS.map((s) => {
                      const unlocked = state.unlockedSkins.includes(s.id);
                      const active = state.globalSkin === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSkinAction(s.id)}
                          className={`w-full min-w-0 rounded-xl p-2.5 text-left flex flex-col gap-1.5 ${
                            active ? 'coc-card-active' : 'coc-card'
                          }`}
                        >
                          <div
                            className="h-11 w-full rounded-lg border-2 border-[#3c2208] shadow-inner"
                            style={{ background: s.previewBg }}
                          />
                          <p className="text-[13px] font-black text-[#26150a] flex items-center justify-between gap-1">
                            <span className="truncate">{s.name}</span>
                            {active ? <Check size={15} strokeWidth={3} className="text-[#235d15] shrink-0" /> : null}
                          </p>
                          <p className="text-[11px] font-extrabold text-[#235d15] leading-snug">
                            {s.id === 'golden'
                              ? '+15% Coins · +15% Beauty'
                              : s.id === 'slate'
                                ? '+20% Coins · +25% Beauty'
                                : s.id === 'tihar'
                                  ? '+30% Coins · +35% Beauty'
                                  : 'Standard Kathmandu'}
                          </p>
                          <span className={`mt-0.5 inline-flex self-start rounded-md px-2 py-0.5 text-[11px] font-black ${
                            active
                              ? 'bg-[#235d15] text-white'
                              : unlocked
                                ? 'bg-[#6e4526] text-[#fff4d6]'
                                : 'bg-[#3c2208] text-[#ffe680]'
                          }`}>
                            {active ? 'Equipped' : unlocked ? 'Equip' : `रू ${s.unlockCost.toLocaleString()}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {tab === 'quests' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {QUESTS.map((q) => {
                      const prog = Math.min(q.target, questProgress(q));
                      const done = prog >= q.target;
                      const claimed = state.claimedQuests.includes(q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => handleClaimQuest(q)}
                          className={`w-full min-w-0 rounded-xl p-3 text-left ${
                            done && !claimed ? 'coc-card-active' : 'coc-card'
                          } ${claimed ? 'opacity-55' : ''}`}
                        >
                          <p className="text-xs font-black text-[#26150a] leading-snug">{q.title}</p>
                          <div className="mt-2 h-2.5 w-full rounded-full bg-[#3c2208]/25 overflow-hidden border border-[#3c2208]/50">
                            <div
                              className="h-full rounded-full bg-[#52b730]"
                              style={{ width: `${(prog / q.target) * 100}%` }}
                            />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] font-black">
                            <span className="text-[#4b2d17] tabular-nums">
                              {prog} / {q.target}
                            </span>
                            <span className={`rounded px-2 py-0.5 ${
                              claimed
                                ? 'bg-black/15 text-[#4b2d17]'
                                : done
                                  ? 'bg-[#235d15] text-white'
                                  : 'bg-[#3c2208] text-[#ffe680]'
                            }`}>
                              {claimed ? 'Claimed' : done ? `Claim रू ${q.rewardCoins}` : `+रू ${q.rewardCoins}`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {tab === 'districts' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {DISTRICTS.map((d) => {
                      const isUnlocked = d.id === 'kathmandu';
                      const active = state.districtId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!isUnlocked}
                          onClick={() => {
                            if (!isUnlocked) return;
                            playTapSound();
                            setState((prev) => ({ ...prev, districtId: d.id as DistrictId }));
                          }}
                          className={`relative w-full min-w-0 rounded-xl p-2.5 text-left ${
                            active
                              ? 'coc-card-active'
                              : isUnlocked
                                ? 'coc-card'
                                : 'coc-card opacity-60 grayscale-[0.45] cursor-not-allowed'
                          }`}
                        >
                          <div
                            className="h-8 w-full rounded-lg border-2 border-[#3c2208] mb-2 flex items-center justify-end pr-1.5"
                            style={{ background: `linear-gradient(135deg, ${d.skyTop}, ${d.groundA})` }}
                          >
                            {!isUnlocked ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-black uppercase text-[#ffe680]">
                                <Lock size={9} strokeWidth={2.5} />
                                Soon
                              </span>
                            ) : active ? (
                              <Check size={14} strokeWidth={3} className="text-[#ffe680] drop-shadow" />
                            ) : null}
                          </div>
                          <p className="text-[13px] font-black text-[#26150a] truncate">{d.name}</p>
                          <p className={`text-[11px] font-extrabold truncate ${isUnlocked ? 'text-[#235d15]' : 'text-[#5c3b20]'}`}>
                            {isUnlocked ? d.bonusLabel : 'Coming soon'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
