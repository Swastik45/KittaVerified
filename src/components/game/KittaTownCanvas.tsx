'use client';

import { useEffect, useRef } from 'react';
import { GRID_SIZE } from '@/lib/game/catalog';
import type {
  DistrictId,
  FloatingText,
  GameParticle,
  PlacedTile,
  SkinId,
} from '@/lib/game/types';
import { gridToIso, isoToGrid, renderKittaTown, type HeroWalkerState } from './isoRenderer';
import { preloadAllBuildingSprites, preloadAllHeroPortraits, preloadAllHeroSprites } from './spriteCache';

interface KittaTownCanvasProps {
  districtId: DistrictId;
  globalSkin: SkinId;
  tiles: PlacedTile[];
  activeCharacters: string[];
  characterLevels: Record<string, number>;
  placeAnims: Map<string, number>;
  particles: GameParticle[];
  selectedCell: { gx: number; gy: number } | null;
  selectedBuildId: string | null;
  floatingTexts: FloatingText[];
  onTileTap: (gx: number, gy: number, screenX: number, screenY: number) => void;
}

export default function KittaTownCanvas({
  districtId,
  globalSkin,
  tiles,
  activeCharacters,
  characterLevels,
  placeAnims,
  particles,
  selectedCell,
  selectedBuildId,
  floatingTexts,
  onTileTap,
}: KittaTownCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const camRef = useRef({
    x: 0,
    y: 0,
    zoom: 1.05,
    tx: 0,
    ty: 0,
    tz: 1.05,
    vx: 0,
    vy: 0,
  });
  const hoverRef = useRef<{ gx: number; gy: number } | null>(null);

  const propsRef = useRef({
    districtId,
    globalSkin,
    tiles,
    activeCharacters,
    characterLevels,
    placeAnims,
    particles,
    selectedCell,
    selectedBuildId,
    floatingTexts,
    onTileTap,
  });
  propsRef.current = {
    districtId,
    globalSkin,
    tiles,
    activeCharacters,
    characterLevels,
    placeAnims,
    particles,
    selectedCell,
    selectedBuildId,
    floatingTexts,
    onTileTap,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    preloadAllBuildingSprites();
    preloadAllHeroPortraits();
    preloadAllHeroSprites();

    // Village is mathematically centered at (0, 0) in renderer!
    camRef.current.x = camRef.current.tx = 0;
    camRef.current.y = camRef.current.ty = 0;
    if (window.innerWidth < 640) {
      camRef.current.zoom = camRef.current.tz = 0.78;
    } else if (window.innerWidth < 1024) {
      camRef.current.zoom = camRef.current.tz = 0.96;
    } else {
      camRef.current.zoom = camRef.current.tz = 1.1;
    }

    const clampCam = () => {
      camRef.current.tx = Math.max(-680, Math.min(680, camRef.current.tx));
      camRef.current.ty = Math.max(-520, Math.min(460, camRef.current.ty));
      camRef.current.tz = Math.max(0.55, Math.min(2.35, camRef.current.tz));
    };

    let rafId = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const centerIso = gridToIso((GRID_SIZE - 1) * 0.5, (GRID_SIZE - 1) * 0.5);
    const screenToCell = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const worldX =
        (px - (rect.width * 0.5 + camRef.current.x)) / camRef.current.zoom + centerIso.sx;
      const worldY =
        (py - (rect.height * 0.43 + camRef.current.y)) / camRef.current.zoom + centerIso.sy;
      const { gx, gy } = isoToGrid(worldX, worldY);
      if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return null;
      return { gx, gy };
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;
    let pinchDist = 0;

    const getPinchDist = () => {
      const pts = Array.from(pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragging = true;
        movedDist = 0;
        lastX = e.clientX;
        lastY = e.clientY;
        camRef.current.vx = 0;
        camRef.current.vy = 0;
      } else if (pointers.size === 2) {
        pinchDist = getPinchDist();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointers.has(e.pointerId)) {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pointers.size === 2) {
        const nextDist = getPinchDist();
        if (pinchDist > 0 && nextDist > 0) {
          camRef.current.tz *= nextDist / pinchDist;
          clampCam();
        }
        pinchDist = nextDist;
        movedDist = 999;
        return;
      }
      if (dragging && pointers.size === 1) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        movedDist += Math.hypot(dx, dy);
        camRef.current.tx += dx;
        camRef.current.ty += dy;
        camRef.current.vx = dx * 0.85;
        camRef.current.vy = dy * 0.85;
        clampCam();
      } else {
        hoverRef.current = screenToCell(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (pointers.size < 2) pinchDist = 0;
      if (wasSingle && movedDist < 9) {
        const cell = screenToCell(e.clientX, e.clientY);
        if (cell) propsRef.current.onTileTap(cell.gx, cell.gy, e.clientX, e.clientY);
      }
      if (pointers.size === 0) dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camRef.current.tz *= e.deltaY < 0 ? 1.11 : 0.9;
      clampCam();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Persistent tile-to-tile connected path-walking hero AI
    const walkersMap = new Map<string, HeroWalkerState>();
    let lastTickMs = performance.now();

    const stepWalkers = (dtSec: number, tiles: PlacedTile[], activeIds: string[]) => {
      const pathTiles = tiles.filter((t) => t.buildingId === 'path_stone');
      const occupiedSolid = new Set(
        tiles.filter((t) => t.buildingId !== 'path_stone').map((t) => `${t.x},${t.y}`)
      );
      const pathLookup = new Set(pathTiles.map((t) => `${t.x},${t.y}`));

      // If player has a real road network (4+ stone tiles), patrol along stone paths.
      // Otherwise (old saves with only 2 tiles!), patrol ALL open walkable tiles around the town!
      const useRoadsOnly = pathTiles.length >= 4;
      const isWalkable = (x: number, y: number) => {
        if (x < 1 || y < 1 || x >= GRID_SIZE - 1 || y >= GRID_SIZE - 1) return false;
        if (useRoadsOnly) return pathLookup.has(`${x},${y}`);
        return !occupiedSolid.has(`${x},${y}`);
      };

      const fallbacks = [
        { x: 5, y: 6 },
        { x: 6, y: 6 },
        { x: 7, y: 6 },
        { x: 8, y: 6 },
      ];
      const activeSet = new Set(activeIds);
      for (const id of Array.from(walkersMap.keys())) {
        if (!activeSet.has(id)) walkersMap.delete(id);
      }

      const pickNextNeighbor = (w: HeroWalkerState) => {
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const neighbors = dirs
          .map(([dx, dy]) => ({ x: w.cx + dx, y: w.cy + dy }))
          .filter((n) => isWalkable(n.x, n.y));
        if (neighbors.length === 0) return null;
        // Prefer NOT reversing back immediately unless dead-end
        const forward = neighbors.filter((n) => !(n.x === w.px && n.y === w.py));
        const pool = forward.length > 0 ? forward : neighbors;
        return pool[Math.floor(Math.random() * pool.length)];
      };

      activeIds.forEach((heroId, idx) => {
        let w = walkersMap.get(heroId);
        if (!w || !isWalkable(w.cx, w.cy)) {
          const spawn =
            pathTiles.length > 0
              ? pathTiles[idx % pathTiles.length]
              : fallbacks[idx % fallbacks.length];
          w = {
            heroId,
            cx: spawn.x,
            cy: spawn.y,
            tx: spawn.x,
            ty: spawn.y,
            px: spawn.x,
            py: spawn.y,
            progress: 0,
            pauseSec: 0.3 + idx * 0.25,
            facingRight: idx % 2 === 0,
          };
          walkersMap.set(heroId, w);
        }

        if (w.pauseSec > 0) {
          w.pauseSec -= dtSec;
          return;
        }

        if (w.tx === w.cx && w.ty === w.cy) {
          const next = pickNextNeighbor(w);
          if (next) {
            const pCur = gridToIso(w.cx, w.cy);
            const pNext = gridToIso(next.x, next.y);
            w.tx = next.x;
            w.ty = next.y;
            w.progress = 0;
            if (Math.abs(pNext.sx - pCur.sx) > 0.5) {
              w.facingRight = pNext.sx > pCur.sx;
            }
          } else {
            w.pauseSec = 1.2;
          }
          return;
        }

        // Smooth walking pace along the connected road
        w.progress += dtSec * 0.78;
        if (w.progress >= 1) {
          w.px = w.cx;
          w.py = w.cy;
          w.cx = w.tx;
          w.cy = w.ty;
          w.progress = 0;
          // Occasionally pause briefly to look around (shows idle frame!)
          if (Math.random() < 0.24) {
            w.pauseSec = 0.7 + Math.random() * 1.1;
          }
        }
      });

      return Array.from(walkersMap.values());
    };

    const loop = () => {
      const nowPerf = performance.now();
      const dtSec = Math.min(0.05, Math.max(0.001, (nowPerf - lastTickMs) * 0.001));
      lastTickMs = nowPerf;

      const cam = camRef.current;
      // Smooth momentum drift after finger/mouse release
      if (!dragging) {
        cam.tx += cam.vx;
        cam.ty += cam.vy;
        cam.vx *= 0.88;
        cam.vy *= 0.88;
        if (Math.abs(cam.vx) < 0.08) cam.vx = 0;
        if (Math.abs(cam.vy) < 0.08) cam.vy = 0;
        clampCam();
      }
      // Silky eased damping toward target camera state
      cam.x += (cam.tx - cam.x) * 0.22;
      cam.y += (cam.ty - cam.y) * 0.22;
      cam.zoom += (cam.tz - cam.zoom) * 0.2;

      const rect = canvas.getBoundingClientRect();
      const p = propsRef.current;
      const heroWalkers = stepWalkers(dtSec, p.tiles, p.activeCharacters);
      renderKittaTown({
        ctx,
        width: rect.width,
        height: rect.height,
        cameraX: cam.x,
        cameraY: cam.y,
        zoom: cam.zoom,
        districtId: p.districtId,
        globalSkin: p.globalSkin,
        tiles: p.tiles,
        activeCharacters: p.activeCharacters,
        characterLevels: p.characterLevels,
        heroWalkers,
        placeAnims: p.placeAnims,
        particles: p.particles,
        hoverCell: hoverRef.current,
        selectedCell: p.selectedCell,
        selectedBuildId: p.selectedBuildId,
        floatingTexts: p.floatingTexts,
        nowMs: Date.now(),
      });
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full cursor-grab active:cursor-grabbing touch-none select-none"
      aria-label="KittaTown 2.5D Isometric Nepal Game Board"
    />
  );
}
