'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  Compass,
  Eye,
  Map as MapIcon,
  MapPin,
  Navigation,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { KittaLogoMark } from '@/components/ui/KittaLogo';
import type { LandWorldInitData } from '@/components/LandWorld';
import ValleyMinimap from '@/components/world/ValleyMinimap';
import ValleyFullMap from '@/components/world/ValleyFullMap';
import MobileTouchControls from '@/components/world/MobileTouchControls';
import {
  TIME_OF_DAY_PRESETS,
  todIdFromValue,
  type CameraMode,
  type TimeOfDayId,
  type ValleyTelemetry,
  type ValleyWaypoint,
  type ValleyWorldHandle,
} from '@/components/world/valleyTypes';

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => null,
});

function labelForProgress(pct: number): string {
  if (pct < 20) return 'Initializing open-world renderer…';
  if (pct < 42) return 'Baking sky IBL & terrain mesh…';
  if (pct < 65) return 'Raising Himalayan range & river…';
  if (pct < 88) return 'Instancing forest & streaming chunks…';
  if (pct < 100) return 'Calibrating shadows & atmosphere…';
  return 'Entering Kathmandu Valley…';
}

function cardinalFromDeg(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export default function ValleyDemoPage() {
  const worldRef = useRef<ValleyWorldHandle | null>(null);
  const telemetryRef = useRef<ValleyTelemetry>({
    x: 0,
    y: 0,
    z: 34,
    yaw: 0,
    speed: 0,
    fps: 60,
    tod: 0.06,
    autoTime: true,
    visibleChunks: 0,
    totalChunks: 0,
    tokensCollected: 0,
    tokensTotal: 12,
    pointerLocked: false,
    cameraMode: 'third',
    isSwimming: false,
    onBridge: false,
    elevationM: 1350,
    nearbyWaypoint: null,
    headingDeg: 0,
  });

  const [progress, setProgress] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderGone, setLoaderGone] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('third');
  const [activeTod, setActiveTod] = useState<TimeOfDayId>('day');
  const [autoTime, setAutoTime] = useState(true);
  const [muted, setMuted] = useState(false);
  const [heading, setHeading] = useState('N 0°');
  const [fps, setFps] = useState(60);
  const [chunkLabel, setChunkLabel] = useState('');
  const [elevationM, setElevationM] = useState(1350);
  const [statusBadge, setStatusBadge] = useState<'none' | 'swimming' | 'bridge'>('none');
  const [tokens, setTokens] = useState({ collected: 0, total: 12 });
  const [waypoints, setWaypoints] = useState<ValleyWaypoint[]>([]);
  const [roadPath, setRoadPath] = useState<{ x: number; z: number }[]>([]);
  const [extraRoads, setExtraRoads] = useState<{ x: number; z: number }[][]>([]);
  const [riverPath, setRiverPath] = useState<{ x: number; z: number }[]>([]);
  const [nearbyWp, setNearbyWp] = useState<ValleyWaypoint | null>(null);
  const [inspectedWp, setInspectedWp] = useState<ValleyWaypoint | null>(null);
  const [showWaypoints, setShowWaypoints] = useState(false);
  const [showFullMap, setShowFullMap] = useState(false);

  const targetRef = useRef(16);
  const readyRef = useRef(false);

  useEffect(() => {
    if (sceneReady) return;
    let disposed = false;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId = 0;

    const onProgress = (e: Event) => {
      const detail = (e as CustomEvent<{ progress?: number }>).detail;
      if (typeof detail?.progress === 'number' && Number.isFinite(detail.progress)) {
        const clamped = Math.max(0, Math.min(98, Math.round(detail.progress)));
        if (clamped > targetRef.current) targetRef.current = clamped;
      }
    };

    const markReady = () => {
      if (readyRef.current) return;
      readyRef.current = true;
      targetRef.current = 100;
    };

    const nudgeTimer = setInterval(() => {
      if (!readyRef.current && targetRef.current < 90) {
        targetRef.current = Math.min(90, targetRef.current + 5);
      }
    }, 180);

    const stepTimer = setInterval(() => {
      if (disposed) return;
      setProgress((prev) => {
        const target = targetRef.current;
        if (prev >= 100) return 100;
        if (prev >= target) return prev;
        const remaining = target - prev;
        const step = readyRef.current
          ? Math.max(4, Math.ceil(remaining * 0.4))
          : Math.max(1, Math.min(4, Math.ceil(remaining * 0.25)));
        const next = Math.min(100, prev + step);
        if (next === 100 && readyRef.current && !finishTimer) {
          finishTimer = setTimeout(() => {
            if (disposed) return;
            rafId = requestAnimationFrame(() => setSceneReady(true));
          }, 140);
        }
        return next;
      });
    }, 40);

    window.addEventListener('kitta:world-progress', onProgress);
    window.addEventListener('kitta:world-ready', markReady, { once: true });
    const fallbackTimer = setTimeout(markReady, 3200);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearInterval(nudgeTimer);
      clearInterval(stepTimer);
      clearTimeout(fallbackTimer);
      if (finishTimer) clearTimeout(finishTimer);
      window.removeEventListener('kitta:world-progress', onProgress);
      window.removeEventListener('kitta:world-ready', markReady);
    };
  }, [sceneReady]);

  useEffect(() => {
    if (!sceneReady || loaderGone) return;
    const t = setTimeout(() => setLoaderGone(true), 520);
    return () => clearTimeout(t);
  }, [sceneReady, loaderGone]);

  const handleInit = useCallback((data: LandWorldInitData) => {
    setWaypoints(data.waypoints);
    setRoadPath(data.roadPath);
    setExtraRoads(data.extraRoads ?? []);
    setRiverPath(data.riverPath);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'm' || e.key === 'M') {
        setShowFullMap((v) => !v);
      } else if (e.key === 'Escape') {
        setShowFullMap(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTelemetry = useCallback((tel: ValleyTelemetry) => {
    telemetryRef.current = tel;
    const nextHeading = `${cardinalFromDeg(tel.headingDeg)} ${Math.round(tel.headingDeg)}°`;
    setHeading((prev) => (prev === nextHeading ? prev : nextHeading));
    setFps((prev) => (prev === tel.fps ? prev : tel.fps));
    const nextTod = todIdFromValue(tel.tod);
    setActiveTod((prev) => (prev === nextTod ? prev : nextTod));
    setAutoTime((prev) => (prev === tel.autoTime ? prev : tel.autoTime));
    const nextChunks = `${tel.visibleChunks}/${tel.totalChunks}`;
    setChunkLabel((prev) => (prev === nextChunks ? prev : nextChunks));
    setElevationM((prev) => (prev === tel.elevationM ? prev : tel.elevationM));
    const nextBadge = tel.isSwimming ? 'swimming' : tel.onBridge ? 'bridge' : 'none';
    setStatusBadge((prev) => (prev === nextBadge ? prev : nextBadge));
    setTokens((prev) =>
      prev.collected === tel.tokensCollected && prev.total === tel.tokensTotal
        ? prev
        : { collected: tel.tokensCollected, total: tel.tokensTotal }
    );
    setNearbyWp((prev) => (prev?.id === tel.nearbyWaypoint?.id ? prev : tel.nearbyWaypoint));
  }, []);

  const handleSelectWaypoint = useCallback((wp: ValleyWaypoint) => {
    worldRef.current?.teleportTo(wp);
    setInspectedWp(wp);
    setShowWaypoints(false);
  }, []);

  const handleToggleCamera = useCallback(() => {
    const next: CameraMode = cameraMode === 'third' ? 'first' : 'third';
    setCameraMode(next);
    worldRef.current?.setCameraMode(next);
  }, [cameraMode]);

  const handleSelectTod = useCallback((id: TimeOfDayId, tod: number) => {
    setActiveTod(id);
    setAutoTime(false);
    worldRef.current?.setTimeOfDay(tod);
  }, []);

  const handleToggleAutoTime = useCallback(() => {
    const next = !autoTime;
    setAutoTime(next);
    worldRef.current?.setAutoTime(next);
  }, [autoTime]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      worldRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleCycleTod = useCallback(() => {
    const idx = TIME_OF_DAY_PRESETS.findIndex((p) => p.id === activeTod);
    const next = TIME_OF_DAY_PRESETS[(idx + 1) % TIME_OF_DAY_PRESETS.length];
    setActiveTod(next.id);
    setAutoTime(false);
    worldRef.current?.setTimeOfDay(next.tod);
  }, [activeTod]);

  return (
    <main className="relative h-[100svh] w-screen overflow-hidden overscroll-none touch-none bg-[#06150d] text-white font-sans select-none">
      {/* Live interactive open-world 3D canvas */}
      <div className="fixed inset-0 z-0">
        <LandWorld
          worldRef={worldRef}
          active
          onInit={handleInit}
          onTelemetry={handleTelemetry}
          onInspectWaypoint={(wp) => setInspectedWp(wp)}
          onCameraModeChange={(m) => setCameraMode(m)}
        />
      </div>

      {/* Loading screen */}
      {!loaderGone ? (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Loading Open World ${progress}%`}
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#061810] via-[#0b2316] to-[#06150d] transition-opacity duration-500 ease-out ${
            sceneReady ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <div className="flex w-full max-w-xs flex-col items-center gap-5 px-6 text-center">
            <div className="rounded-2xl border border-[#d4ae60]/50 bg-[#091d13] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
              <KittaLogoMark size={36} className="text-[#fffaf0]" accentColor="#f3cb68" />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold tracking-[0.26em] uppercase text-[#ffe8a3]">
                Kathmandu Valley 3D
              </p>
              <p className="text-xs sm:text-sm text-[#e6e1d3]/80">{labelForProgress(progress)}</p>
            </div>
            <div className="w-full space-y-2">
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c9952a] via-[#ffe7a6] to-[#f3cb68] shadow-[0_0_10px_rgba(243,203,104,0.6)] transition-[width] duration-75 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] tracking-wider uppercase">
                <span className="text-white/45">Loading</span>
                <span className="font-bold text-[#ffe8a3] tabular-nums">{progress}%</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Top HUD Bar — single sleek row on mobile, full bar on desktop */}
      <header className="fixed top-0 inset-x-0 z-40 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5 pt-[max(0.6rem,env(safe-area-inset-top))] pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex items-center justify-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 p-2 sm:px-3 sm:py-1.5 font-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
          >
            <ArrowLeft size={12} />
            <span className="hidden sm:inline">Home</span>
          </Link>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-[#f3cb68]/35 px-2.5 py-1.5 font-mono text-[10px] sm:text-[11px] font-semibold text-[#ffe8a3] tabular-nums">
            <Compass size={12} className="text-[#f3cb68]" />
            <span>{heading}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-[#f3cb68]/35 px-2 sm:px-2.5 py-1.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#ffe8a3] tabular-nums">
            <Sparkles size={11} className="text-[#f3cb68]" />
            <span>
              {tokens.collected}/{tokens.total}
            </span>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-2.5 py-1.5 font-mono text-[10px] text-white/80 tabular-nums">
            <span>{fps} FPS</span>
            <span className="text-white/40">· {elevationM}m</span>
            {chunkLabel ? <span className="text-white/40">· {chunkLabel}</span> : null}
          </span>
          {statusBadge !== 'none' ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border ${
                statusBadge === 'swimming'
                  ? 'bg-cyan-500/30 border-cyan-300/60 text-cyan-100'
                  : 'bg-amber-500/30 border-amber-300/60 text-amber-100'
              }`}
            >
              {statusBadge === 'swimming' ? 'SWIMMING' : 'BRIDGE'}
            </span>
          ) : null}
        </div>

        {/* Desktop Time-of-Day strip + Auto cycle toggle */}
        <div className="pointer-events-auto hidden lg:flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 p-1">
          <button
            type="button"
            onClick={handleToggleAutoTime}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[10px] font-bold tracking-wider transition-colors ${
              autoTime
                ? 'bg-emerald-500/85 text-[#06180f]'
                : 'bg-white/10 text-white/75 hover:text-white'
            }`}
            title="Toggle automatic day/night cycle"
          >
            {autoTime ? <Pause size={10} /> : <Play size={10} />}
            <span>AUTO</span>
          </button>
          {TIME_OF_DAY_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectTod(p.id, p.tod)}
              className={`rounded-full px-2 py-1 font-mono text-[10px] font-bold tracking-wider transition-colors ${
                activeTod === p.id
                  ? 'bg-[#f3cb68] text-[#102116]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={handleCycleTod}
            className="lg:hidden inline-flex items-center justify-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 p-2 sm:px-2.5 sm:py-1.5 font-mono text-[10px] font-bold tracking-wider uppercase text-[#ffe8a3] hover:border-[#f3cb68] transition-colors"
            title="Cycle time of day"
            aria-label="Cycle time of day"
          >
            <Sun size={12} className="text-[#f3cb68]" />
            <span className="hidden sm:inline">{activeTod}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleCamera}
            className="inline-flex items-center justify-center gap-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 p-2 sm:px-3 sm:py-1.5 font-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
            title="Toggle 1st / 3rd person view (V)"
            aria-label="Toggle camera view"
          >
            {cameraMode === 'third' ? <User size={12} /> : <Eye size={12} />}
            <span className="hidden sm:inline">{cameraMode === 'third' ? '3rd View' : '1st View'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center justify-center rounded-full bg-black/50 backdrop-blur-md border border-white/20 p-2 text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
            title={muted ? 'Unmute audio' : 'Mute audio'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
          <button
            type="button"
            onClick={() => worldRef.current?.resetSpawn()}
            className="inline-flex items-center justify-center rounded-full bg-black/50 backdrop-blur-md border border-white/20 p-2 text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
            title="Reset to trailhead spawn"
            aria-label="Reset to trailhead spawn"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </header>

      {/* Nearby waypoint prompt — sits cleanly under top bar on mobile (no keyboard E key), bottom-center on desktop */}
      {nearbyWp && !inspectedWp ? (
        <div className="fixed top-[max(3.4rem,calc(env(safe-area-inset-top)+2.75rem))] md:top-auto md:bottom-24 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
          <button
            type="button"
            onClick={() => setInspectedWp(nearbyWp)}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#091d13]/90 backdrop-blur-md border border-[#f3cb68]/70 px-3 sm:px-4 py-1.5 sm:py-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#ffe8a3] shadow-xl hover:scale-105 transition-transform whitespace-nowrap"
          >
            <MapPin size={12} className="text-[#f3cb68]" />
            <span>{nearbyWp.label}</span>
            <span className="hidden md:inline-block rounded bg-[#f3cb68] px-1.5 py-0.5 text-[10px] text-[#091d13]">E</span>
          </button>
        </div>
      ) : null}

      {/* Inspected waypoint card */}
      {inspectedWp ? (
        <aside className="fixed top-20 left-3 sm:left-5 z-50 w-[min(320px,calc(100vw-1.5rem))] rounded-2xl bg-[#071810]/90 backdrop-blur-xl border border-[#f3cb68]/50 p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.2em] uppercase text-[#f3cb68]">
                {inspectedWp.kicker}
              </p>
              <h2 className="mt-0.5 text-base font-bold text-white">{inspectedWp.label}</h2>
            </div>
            <button
              type="button"
              onClick={() => setInspectedWp(null)}
              className="rounded-full p-1 text-white/60 hover:text-white hover:bg-white/10"
              aria-label="Close landmark card"
            >
              <X size={15} />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#e6e1d3]/85">{inspectedWp.description}</p>
        </aside>
      ) : null}

      {/* Mobile touch joystick + run/jump buttons */}
      <MobileTouchControls
        onTouchInput={(input) => worldRef.current?.setTouchInput(input)}
        onJump={() => worldRef.current?.triggerJump()}
      />

      {/* Bottom-left fast-travel waypoints menu */}
      <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 sm:left-5 z-40 flex flex-col items-start gap-2">
        {showWaypoints ? (
          <div className="w-60 max-h-[58svh] overflow-y-auto rounded-2xl bg-[#071810]/95 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl space-y-0.5">
            {waypoints.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => handleSelectWaypoint(wp)}
                className="w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs text-white/90 hover:bg-white/10 transition-colors"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: wp.accent }}
                />
                <span className="truncate font-medium">{wp.label}</span>
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setShowFullMap(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 px-2.5 sm:px-3.5 py-1.5 sm:py-2 font-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#ffe8a3] hover:border-[#f3cb68] transition-colors"
          aria-label="Open full map"
          title="Open full map (M)"
        >
          <MapIcon size={12} className="text-[#f3cb68]" />
          <span className="hidden sm:inline">Map</span>
        </button>
        <button
          type="button"
          onClick={() => setShowWaypoints((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 px-2.5 sm:px-3.5 py-1.5 sm:py-2 font-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
          aria-label="Toggle waypoints menu"
        >
          <Navigation size={12} className="text-[#f3cb68]" />
          <span className="hidden sm:inline">Waypoints</span>
          <span className="tabular-nums">({waypoints.length})</span>
        </button>
      </div>

      {/* Desktop controls legend */}
      <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 hidden lg:flex items-center gap-3 rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-4 py-1.5 font-mono text-[10px] tracking-wider uppercase text-white/80 pointer-events-none">
        <span>WASD Move</span>
        <span className="text-white/30">·</span>
        <span>Shift Sprint</span>
        <span className="text-white/30">·</span>
        <span>Space Jump</span>
        <span className="text-white/30">·</span>
        <span>M Map</span>
        <span className="text-white/30">·</span>
        <span>V View</span>
      </div>

      {/* Bottom-right interactive radar minimap (slightly compact on mobile) */}
      <div className="fixed bottom-[max(0.6rem,env(safe-area-inset-bottom))] right-2.5 sm:right-5 z-40 scale-[0.76] origin-bottom-right sm:scale-100">
        <ValleyMinimap
          telemetryRef={telemetryRef}
          waypoints={waypoints}
          roadPath={roadPath}
          extraRoads={extraRoads}
          riverPath={riverPath}
          onSelectWaypoint={handleSelectWaypoint}
          onOpenFullMap={() => setShowFullMap(true)}
        />
      </div>

      {/* Interactive Full Map overlay (M key or click minimap/Map button) */}
      <ValleyFullMap
        open={showFullMap}
        onClose={() => setShowFullMap(false)}
        telemetryRef={telemetryRef}
        waypoints={waypoints}
        roadPaths={[roadPath, ...extraRoads]}
        riverPath={riverPath}
        onSelectWaypoint={handleSelectWaypoint}
      />
    </main>
  );
}
