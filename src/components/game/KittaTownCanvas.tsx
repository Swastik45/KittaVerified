'use client';

import { useEffect, useRef } from 'react';
import { GRID_SIZE } from '@/lib/game/catalog';
import type { DistrictId, FloatingText, PlacedTile, SkinId } from '@/lib/game/types';
import { isoToGrid, renderKittaTown } from './isoRenderer';
import { preloadAllBuildingSprites } from './spriteCache';

interface KittaTownCanvasProps {
  districtId: DistrictId;
  globalSkin: SkinId;
  tiles: PlacedTile[];
  activeCharacters: string[];
  characterLevels: Record<string, number>;
  selectedCell: { gx: number; gy: number } | null;
  selectedBuildId: string | null;
  floatingTexts: FloatingText[];
  onTileTap: (gx: number, gy: number) => void;
}

export default function KittaTownCanvas({
  districtId,
  globalSkin,
  tiles,
  activeCharacters,
  characterLevels,
  selectedCell,
  selectedBuildId,
  floatingTexts,
  onTileTap,
}: KittaTownCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const camRef = useRef({ x: 0, y: 40, zoom: 1 });
  const hoverRef = useRef<{ gx: number; gy: number } | null>(null);

  // Latest props ref so RAF loop never restarts on state updates
  const propsRef = useRef({
    districtId,
    globalSkin,
    tiles,
    activeCharacters,
    characterLevels,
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

    // Fill viewport generously on both phone and desktop (CoC-style framing)
    if (window.innerWidth < 640) {
      camRef.current.zoom = 0.88;
      camRef.current.y = -40;
    } else if (window.innerWidth < 1024) {
      camRef.current.zoom = 1.08;
      camRef.current.y = -65;
    } else {
      camRef.current.zoom = 1.28;
      camRef.current.y = -95;
    }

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

    const screenToCell = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const worldX = (px - (rect.width * 0.5 + camRef.current.x)) / camRef.current.zoom;
      const worldY = (py - (rect.height * 0.26 + camRef.current.y)) / camRef.current.zoom;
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
          const factor = nextDist / pinchDist;
          camRef.current.zoom = Math.max(0.45, Math.min(2.1, camRef.current.zoom * factor));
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
        camRef.current.x = Math.max(-680, Math.min(680, camRef.current.x + dx));
        camRef.current.y = Math.max(-520, Math.min(460, camRef.current.y + dy));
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
      if (wasSingle && movedDist < 8) {
        const cell = screenToCell(e.clientX, e.clientY);
        if (cell) propsRef.current.onTileTap(cell.gx, cell.gy);
      }
      if (pointers.size === 0) dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      camRef.current.zoom = Math.max(0.45, Math.min(2.1, camRef.current.zoom * factor));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const loop = () => {
      const rect = canvas.getBoundingClientRect();
      const p = propsRef.current;
      renderKittaTown({
        ctx,
        width: rect.width,
        height: rect.height,
        cameraX: camRef.current.x,
        cameraY: camRef.current.y,
        zoom: camRef.current.zoom,
        districtId: p.districtId,
        globalSkin: p.globalSkin,
        tiles: p.tiles,
        activeCharacters: p.activeCharacters,
        characterLevels: p.characterLevels,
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
