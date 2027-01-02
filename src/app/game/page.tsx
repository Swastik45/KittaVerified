'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Coins,
  Hammer,
  MapPin,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import KittaTownCanvas from '@/components/game/KittaTownCanvas';
import HeroCardPortrait from '@/components/game/HeroCardPortrait';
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
  getCycleIncome,
  getPlayerLevel,
  getTotalBeauty,
  getUpgradeCost,
  isTileReady,
} from '@/lib/game/catalog';
import type {
  DistrictId,
  FloatingText,
  GameSaveState,
  QuestDef,
  SkinId,
} from '@/lib/game/types';

type DrawerTab = 'build' | 'heroes' | 'skins' | 'quests' | 'districts';

export default function KittaTownGamePage() {
  const [state, setState] = useState<GameSaveState>(() => createInitialGameState());
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('build');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedBuildId, setSelectedBuildId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ gx: number; gy: number } | null>(null);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [tick, setTick] = useState(0);
  const floatIdRef = useRef(1);

  // Load saved game on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(GAME_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameSaveState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.tiles)) {
          setState({
            ...parsed,
            unlockedCharacters:
              Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
                ? parsed.unlockedCharacters
                : ['aarav_surveyor'],
            activeCharacters:
              Array.isArray(parsed.activeCharacters)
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
      // ignore corrupted local save
    } finally {
      setHydrated(true);
    }
  }, []);

  // Auto-save whenever state changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(GAME_SAVE_KEY, JSON.stringify({ ...state, savedAt: Date.now() }));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  // Lightweight UI tick so "Collect All" badge updates live
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const pushFloat = useCallback((x: number, y: number, text: string, color = '#ffe8a3') => {
    const id = floatIdRef.current++;
    const now = Date.now();
    setFloatingTexts((prev) => [
      ...prev.filter((f) => now - f.createdAt < f.durationMs),
      { id, x, y, text, color, createdAt: now, durationMs: 1200 },
    ]);
  }, []);

  const nowMs = Date.now();
  const beauty = useMemo(() => getTotalBeauty(state.tiles), [state.tiles]);
  const level = useMemo(() => getPlayerLevel(state.xp), [state.xp]);
  const district = DISTRICT_MAP[state.districtId];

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

  const calcEarned = useCallback(
    (buildingId: string, lv: number) => {
      const def = BUILDING_MAP[buildingId];
      if (!def) return 0;
      let amt = getCycleIncome(def, lv, state.districtId) * heroMults.allMult;
      if (def.category === 'shop') amt *= heroMults.shopMult;
      if (def.id === 'chiya_stall' || def.id === 'momo_shop') amt *= heroMults.stallMult;
      if (def.id === 'stupa' || def.id === 'orchard') amt *= heroMults.stupaOrchardMult;
      return Math.round(amt);
    },
    [state.districtId, heroMults]
  );

  const calcUpgradeCost = useCallback(
    (buildingId: string, lv: number) => {
      const def = BUILDING_MAP[buildingId];
      if (!def) return 0;
      return Math.max(10, Math.round(getUpgradeCost(def, lv) * (1 - heroMults.upgradeDiscount)));
    },
    [heroMults.upgradeDiscount]
  );

  const handleHeroUnlockOrToggle = (heroId: string) => {
    const def = CHARACTER_MAP[heroId];
    if (!def) return;
    if (unlockedChars.includes(heroId)) {
      const isDeployed = activeChars.includes(heroId);
      setState((prev) => ({
        ...prev,
        activeCharacters: isDeployed
          ? (prev.activeCharacters ?? []).filter((id) => id !== heroId)
          : [...(prev.activeCharacters ?? []), heroId],
      }));
      return;
    }
    if (state.coins < def.unlockCost) return;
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
    setState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      xp: prev.xp + 35 * lv,
      characterLevels: { ...(prev.characterLevels ?? { aarav_surveyor: 1 }), [heroId]: lv + 1 },
    }));
  };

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
    (gx: number, gy: number) => {
      const existing = state.tiles.find((t) => t.x === gx && t.y === gy);
      const now = Date.now();

      // Tapping an existing ready building collects income right away
      if (existing && !selectedBuildId) {
        const def = BUILDING_MAP[existing.buildingId];
        if (def && isTileReady(existing, now)) {
          const earned = calcEarned(existing.buildingId, existing.level);
          setState((prev) => ({
            ...prev,
            coins: prev.coins + earned,
            xp: prev.xp + 8,
            totalCollected: prev.totalCollected + 1,
            tiles: prev.tiles.map((t) =>
              t.x === gx && t.y === gy ? { ...t, lastCollectedAt: now } : t
            ),
          }));
          pushFloat(gx, gy, `+₹${earned}`, '#fde047');
        }
        setSelectedCell({ gx, gy });
        return;
      }

      // Placing a new building
      if (selectedBuildId) {
        if (existing) {
          pushFloat(gx, gy, 'Occupied', '#f87171');
          return;
        }
        const def = BUILDING_MAP[selectedBuildId];
        if (!def) return;
        if (state.coins < def.cost) {
          pushFloat(gx, gy, `Need ₹${def.cost}`, '#f87171');
          return;
        }
        setState((prev) => ({
          ...prev,
          coins: prev.coins - def.cost,
          xp: prev.xp + def.xp,
          tiles: [
            ...prev.tiles,
            { x: gx, y: gy, buildingId: def.id, level: 1, lastCollectedAt: now },
          ],
        }));
        pushFloat(gx, gy, `+${def.xp} XP`, '#6ee7b7');
        setSelectedCell({ gx, gy });
        return;
      }

      setSelectedCell(null);
    },
    [state.tiles, state.coins, state.districtId, selectedBuildId, pushFloat]
  );

  const handleCollectAll = () => {
    const now = Date.now();
    let totalEarned = 0;
    let collected = 0;
    const nextTiles = state.tiles.map((t) => {
      const def = BUILDING_MAP[t.buildingId];
      if (def && isTileReady(t, now)) {
        const amt = calcEarned(t.buildingId, t.level);
        totalEarned += amt;
        collected++;
        pushFloat(t.x, t.y, `+₹${amt}`, '#fde047');
        return { ...t, lastCollectedAt: now };
      }
      return t;
    });
    if (collected === 0) return;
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
      pushFloat(selectedTile.x, selectedTile.y, `Need ₹${cost}`, '#f87171');
      return;
    }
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
    pushFloat(selectedTile.x, selectedTile.y, `Lv.${selectedTile.level + 1}!`, '#6ee7b7');
  };

  const handleRemove = () => {
    if (!selectedTile || !selectedDef) return;
    const refund = Math.round(selectedDef.cost * 0.5);
    setState((prev) => ({
      ...prev,
      coins: prev.coins + refund,
      tiles: prev.tiles.filter((t) => !(t.x === selectedTile.x && t.y === selectedTile.y)),
    }));
    pushFloat(selectedTile.x, selectedTile.y, `+₹${refund}`, '#fcd34d');
    setSelectedCell(null);
  };

  const handleTileSkin = (skinId: SkinId) => {
    if (!selectedTile || !state.unlockedSkins.includes(skinId)) return;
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
      setState((prev) => ({ ...prev, globalSkin: skinId }));
      return;
    }
    if (state.coins < skin.unlockCost) return;
    setState((prev) => ({
      ...prev,
      coins: prev.coins - skin.unlockCost,
      unlockedSkins: [...prev.unlockedSkins, skinId],
      globalSkin: skinId,
    }));
  };

  const handleClaimQuest = (q: QuestDef) => {
    if (state.claimedQuests.includes(q.id)) return;
    if (questProgress(q) < q.target) return;
    setState((prev) => ({
      ...prev,
      coins: prev.coins + q.rewardCoins,
      xp: prev.xp + 40,
      claimedQuests: [...prev.claimedQuests, q.id],
    }));
  };

  const handleDistrict = (id: DistrictId) => {
    setState((prev) => ({ ...prev, districtId: id }));
  };

  const handleReset = () => {
    if (!window.confirm('Reset your KittaTown plot back to the starter layout?')) return;
    const fresh = createInitialGameState();
    setState(fresh);
    setSelectedCell(null);
    setSelectedBuildId(null);
  };

  const claimableQuests = QUESTS.filter(
    (q) => !state.claimedQuests.includes(q.id) && questProgress(q) >= q.target
  ).length;

  return (
    <main className="relative h-[100svh] w-screen overflow-hidden overscroll-none bg-[#0d261c] text-white font-sans select-none">
      {/* 2.5D Isometric Canvas */}
      <div className="fixed inset-0 z-0">
        <KittaTownCanvas
          districtId={state.districtId}
          globalSkin={state.globalSkin}
          tiles={state.tiles}
          activeCharacters={activeChars}
          characterLevels={charLevels}
          selectedCell={selectedCell}
          selectedBuildId={selectedBuildId}
          floatingTexts={floatingTexts}
          onTileTap={handleTileTap}
        />
      </div>

      {/* Top HUD Bar */}
      <header className="fixed top-0 inset-x-0 z-40 flex items-center justify-between gap-2 px-3 sm:px-5 pt-[max(0.65rem,env(safe-area-inset-top))] pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 px-3 py-1.5 font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
          >
            <ArrowLeft size={13} />
            <span className="hidden sm:inline">Home</span>
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full bg-black/55 backdrop-blur-md border border-[#f3cb68]/45 px-3 py-1.5">
            <span className="font-mono text-[10px] sm:text-xs font-bold text-[#f3cb68]">
              LV {level}
            </span>
            <span className="h-3 w-px bg-white/20" />
            <span className="inline-flex items-center gap-1 font-mono text-xs sm:text-sm font-bold text-[#ffe8a3] tabular-nums">
              <Coins size={13} className="text-[#f3cb68]" />
              {state.coins.toLocaleString()}
            </span>
            <span className="hidden sm:block h-3 w-px bg-white/20" />
            <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-300 tabular-nums">
              <Sparkles size={12} />
              {beauty}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {readyCount > 0 ? (
            <button
              type="button"
              onClick={handleCollectAll}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f3cb68] text-[#142318] px-3 py-1.5 font-mono text-[10px] sm:text-xs font-extrabold uppercase tracking-wider shadow-lg hover:bg-[#ffe599] active:scale-95 transition-all animate-pulse"
            >
              <Coins size={13} />
              <span>Collect ({readyCount})</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setTab('districts');
              setDrawerOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/90 hover:border-[#f3cb68]"
          >
            <MapPin size={12} className="text-[#f3cb68]" />
            {district.name}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center rounded-full bg-black/55 backdrop-blur-md border border-white/20 p-2 text-white/80 hover:border-red-400 hover:text-red-300 transition-colors"
            title="Reset plot"
            aria-label="Reset plot"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </header>

      {/* Active Build Mode banner */}
      {selectedBuildId ? (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
          <button
            type="button"
            onClick={() => setSelectedBuildId(null)}
            className="inline-flex items-center gap-2 rounded-full bg-[#0a2117]/90 backdrop-blur-md border border-[#f3cb68]/70 px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#ffe8a3] shadow-xl"
          >
            <span>Tap an empty tile to place {BUILDING_MAP[selectedBuildId]?.name}</span>
            <X size={13} />
          </button>
        </div>
      ) : null}

      {/* Selected Tile Inspector Card */}
      {selectedTile && selectedDef && !selectedBuildId ? (
        <aside className="fixed top-14 right-3 sm:right-5 z-40 w-[min(270px,calc(100vw-1.5rem))] rounded-2xl bg-[#071911]/90 backdrop-blur-xl border border-[#f3cb68]/45 p-3.5 shadow-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#f3cb68]">
                {selectedDef.nepaliTag} · LV {selectedTile.level}
              </p>
              <h2 className="text-sm font-extrabold text-white">{selectedDef.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
              aria-label="Close inspector"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-white/80">
            {selectedDef.incomePerCycle > 0 ? (
              <span className="text-[#ffe8a3] font-bold">
                ₹{calcEarned(selectedTile.buildingId, selectedTile.level)}/{selectedDef.cycleSeconds}s
              </span>
            ) : null}
            <span className="text-emerald-300">+{selectedDef.beauty * selectedTile.level} beauty</span>
          </div>

          {/* Per-building skin quick swap */}
          {state.unlockedSkins.length > 1 ? (
            <div className="flex items-center gap-1.5 pt-0.5">
              {state.unlockedSkins.map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => handleTileSkin(sid)}
                  className={`h-5 w-5 rounded-full border-2 transition-transform ${
                    (selectedTile.skinId || state.globalSkin) === sid
                      ? 'border-white scale-110'
                      : 'border-white/25'
                  }`}
                  style={{ background: SKIN_MAP[sid].previewBg }}
                  title={SKIN_MAP[sid].name}
                  aria-label={`Apply ${SKIN_MAP[sid].name} skin`}
                />
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            {selectedDef.upgradable && selectedTile.level < selectedDef.maxLevel ? (
              <button
                type="button"
                onClick={handleUpgrade}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#f3cb68] text-[#102116] px-2.5 py-2 font-mono text-[10px] font-extrabold uppercase tracking-wider hover:bg-[#ffe599] transition-colors"
              >
                <ArrowUpCircle size={13} />
                <span>Upgrade ₹{calcUpgradeCost(selectedTile.buildingId, selectedTile.level)}</span>
              </button>
            ) : selectedDef.upgradable ? (
              <span className="flex-1 text-center font-mono text-[10px] font-bold uppercase text-emerald-300">
                Max Level
              </span>
            ) : null}

            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 px-2.5 py-2 font-mono text-[10px] font-bold uppercase hover:bg-red-500/35 transition-colors"
              title="Remove for 50% refund"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </aside>
      ) : null}

      {/* Bottom Dock Drawer (Build / Skins / Quests / Districts) */}
      <section className="fixed bottom-0 inset-x-0 z-40 px-2 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">
        <div className="mx-auto max-w-4xl pointer-events-auto">
          {/* Tab Pills */}
          <div className="flex items-center justify-center gap-1.5 mb-1.5">
            {(
              [
                { id: 'build', label: 'Build', icon: Hammer },
                { id: 'heroes', label: 'Heroes', icon: Users, badge: activeChars.length },
                { id: 'skins', label: 'Skins', icon: Palette },
                { id: 'quests', label: 'Quests', icon: Trophy, badge: claimableQuests },
                { id: 'districts', label: 'Districts', icon: MapPin },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = drawerOpen && tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (active) setDrawerOpen(false);
                    else {
                      setTab(item.id);
                      setDrawerOpen(true);
                    }
                  }}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-md border transition-all ${
                    active
                      ? 'bg-[#f3cb68] text-[#102116] border-[#f3cb68]'
                      : 'bg-black/60 text-white/90 border-white/20 hover:border-[#f3cb68]'
                  }`}
                >
                  <Icon size={12} />
                  <span>{item.label}</span>
                  {'badge' in item && item.badge ? (
                    <span className="ml-0.5 rounded-full bg-red-500 px-1.5 text-[9px] font-black text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Drawer Content */}
          {drawerOpen ? (
            <div className="rounded-2xl bg-[#071810]/90 backdrop-blur-xl border border-white/15 p-2.5 shadow-2xl overflow-x-auto">
              {tab === 'build' ? (
                <div className="flex gap-2 min-w-max">
                  {BUILDINGS.map((b) => {
                    const selected = selectedBuildId === b.id;
                    const canAfford = state.coins >= b.cost;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBuildId(selected ? null : b.id)}
                        className={`w-[116px] shrink-0 rounded-xl border p-2 text-left transition-all ${
                          selected
                            ? 'border-[#f3cb68] bg-[#f3cb68]/20 scale-[1.03]'
                            : canAfford
                              ? 'border-white/15 bg-white/5 hover:border-white/40'
                              : 'border-white/10 bg-white/[0.02] opacity-55'
                        }`}
                      >
                        <div className="h-14 w-full flex items-center justify-center mb-1.5">
                          {b.id !== 'path_stone' && b.id !== 'solar_grid' ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/game/buildings/${b.id}.png`}
                              alt={b.name}
                              loading="lazy"
                              decoding="async"
                              className="h-14 w-14 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
                            />
                          ) : (
                            <span
                              className="h-8 w-8 rounded-xl border border-white/25 shadow-inner flex items-center justify-center text-xs font-bold text-white"
                              style={{ backgroundColor: b.accent }}
                            >
                              {b.id === 'path_stone' ? '⊞' : '☀'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">{b.name}</span>
                          <span className="font-mono text-[10px] font-bold text-[#ffe8a3] shrink-0">
                            ₹{b.cost}
                          </span>
                        </div>
                        <p className="font-mono text-[9px] text-emerald-300/90 truncate mt-0.5">
                          {b.incomePerCycle > 0
                            ? `+₹${b.incomePerCycle}/${b.cycleSeconds}s`
                            : `+${b.beauty} beauty`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {tab === 'heroes' ? (
                <div className="flex gap-2.5 min-w-max">
                  {CHARACTERS.map((hero) => {
                    const unlocked = unlockedChars.includes(hero.id);
                    const deployed = activeChars.includes(hero.id);
                    const lv = charLevels[hero.id] || 1;
                    const upgCost = getCharacterUpgradeCost(hero, lv);
                    const rarity = RARITY_STYLE[hero.rarity];
                    const canBuy = state.coins >= hero.unlockCost;
                    const canUpg = state.coins >= upgCost && lv < hero.maxLevel;
                    return (
                      <div
                        key={hero.id}
                        className={`w-[172px] shrink-0 rounded-2xl border-2 bg-gradient-to-b p-2.5 flex flex-col gap-1.5 shadow-xl ${rarity.border} ${rarity.bg}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`rounded-full border px-1.5 py-0.5 font-mono text-[8px] font-black tracking-wider ${rarity.badge}`}>
                            {rarity.label}
                          </span>
                          <span className="font-mono text-[10px] font-extrabold text-[#ffe8a3]">
                            {unlocked ? `LV ${lv}` : `₹${hero.unlockCost}`}
                          </span>
                        </div>

                        <HeroCardPortrait hero={hero} />

                        <div className="text-center">
                          <p className="text-xs font-extrabold text-white leading-tight">{hero.name}</p>
                          <p className="font-mono text-[9px] text-white/65">{hero.nepaliTitle} · {hero.role}</p>
                        </div>

                        <div className="rounded-lg bg-black/35 border border-white/10 px-2 py-1 text-center font-mono text-[9.5px] font-bold text-emerald-300">
                          {hero.perkLabel}
                        </div>

                        <div className="flex items-center gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleHeroUnlockOrToggle(hero.id)}
                            disabled={!unlocked && !canBuy}
                            className={`flex-1 rounded-lg px-2 py-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider transition-colors ${
                              !unlocked
                                ? canBuy
                                  ? 'bg-[#f3cb68] text-[#102116] hover:bg-[#ffe599]'
                                  : 'bg-white/10 text-white/40 cursor-not-allowed'
                                : deployed
                                  ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35'
                                  : 'bg-white/15 border border-white/25 text-white hover:border-[#f3cb68]'
                            }`}
                          >
                            {!unlocked ? `Unlock ₹${hero.unlockCost}` : deployed ? 'On Map ✓' : 'Deploy'}
                          </button>

                          {unlocked && lv < hero.maxLevel ? (
                            <button
                              type="button"
                              onClick={() => handleHeroUpgrade(hero.id)}
                              disabled={!canUpg}
                              className={`rounded-lg px-2 py-1.5 font-mono text-[9.5px] font-extrabold uppercase transition-colors ${
                                canUpg
                                  ? 'bg-[#f3cb68] text-[#102116] hover:bg-[#ffe599]'
                                  : 'bg-white/10 text-white/35 cursor-not-allowed'
                              }`}
                              title={`Upgrade to LV ${lv + 1} for ₹${upgCost}`}
                            >
                              ↑₹{upgCost}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {tab === 'skins' ? (
                <div className="flex gap-2.5 min-w-max">
                  {SKINS.map((s) => {
                    const unlocked = state.unlockedSkins.includes(s.id);
                    const active = state.globalSkin === s.id;
                    const canAfford = state.coins >= s.unlockCost;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSkinAction(s.id)}
                        className={`w-[165px] shrink-0 rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[#f3cb68] bg-[#f3cb68]/20'
                            : 'border-white/15 bg-white/5 hover:border-white/40'
                        }`}
                      >
                        <div
                          className="h-9 w-full rounded-lg border border-white/20 mb-2"
                          style={{ background: s.previewBg }}
                        />
                        <p className="text-xs font-bold text-white flex items-center justify-between gap-1">
                          <span className="truncate">{s.name}</span>
                          {active ? <Check size={13} className="text-[#f3cb68]" /> : null}
                        </p>
                        <p className="font-mono text-[10px] mt-0.5 text-[#ffe8a3]">
                          {active
                            ? 'Active'
                            : unlocked
                              ? 'Tap to equip'
                              : canAfford
                                ? `Unlock ₹${s.unlockCost}`
                                : `Need ₹${s.unlockCost}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {tab === 'quests' ? (
                <div className="flex gap-2 min-w-max">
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
                        className={`w-[190px] shrink-0 rounded-xl border p-2.5 text-left transition-all ${
                          claimed
                            ? 'border-white/10 bg-white/[0.02] opacity-55'
                            : done
                              ? 'border-[#f3cb68] bg-[#f3cb68]/20 hover:bg-[#f3cb68]/30'
                              : 'border-white/15 bg-white/5'
                        }`}
                      >
                        <p className="text-[11px] font-bold text-white leading-snug">{q.title}</p>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#f3cb68]"
                            style={{ width: `${(prog / q.target) * 100}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px]">
                          <span className="text-white/70 tabular-nums">
                            {prog}/{q.target}
                          </span>
                          <span className={done && !claimed ? 'text-[#fde047] font-bold' : 'text-emerald-300'}>
                            {claimed ? 'Claimed' : done ? `Claim ₹${q.rewardCoins}` : `+₹${q.rewardCoins}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {tab === 'districts' ? (
                <div className="flex gap-2 min-w-max">
                  {DISTRICTS.map((d) => {
                    const active = state.districtId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleDistrict(d.id)}
                        className={`w-[150px] shrink-0 rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[#f3cb68] bg-[#f3cb68]/20'
                            : 'border-white/15 bg-white/5 hover:border-white/40'
                        }`}
                      >
                        <div
                          className="h-6 w-full rounded-md border border-white/20 mb-2"
                          style={{ background: `linear-gradient(135deg, ${d.skyTop}, ${d.groundA})` }}
                        />
                        <p className="text-xs font-bold text-white">{d.name}</p>
                        <p className="font-mono text-[10px] text-emerald-300 mt-0.5">{d.bonusLabel}</p>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
