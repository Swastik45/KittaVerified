'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { VALLEY_WORLD_BOUNDS } from './valleyTerrain';
import type { ValleyTelemetry, ValleyWaypoint } from './valleyTypes';

interface ValleyFullMapProps {
  open: boolean;
  onClose: () => void;
  telemetryRef: React.MutableRefObject<ValleyTelemetry>;
  waypoints: ValleyWaypoint[];
  roadPaths: { x: number; z: number }[][];
  riverPath: { x: number; z: number }[];
  onSelectWaypoint: (wp: ValleyWaypoint) => void;
}

const W = 520;
const H = 620;

export default function ValleyFullMap({
  open,
  onClose,
  telemetryRef,
  waypoints,
  roadPaths,
  riverPath,
  onSelectWaypoint,
}: ValleyFullMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const worldToPx = (wx: number, wz: number) => {
    const padX = 28;
    const padY = 28;
    const spanX = VALLEY_WORLD_BOUNDS.maxX - VALLEY_WORLD_BOUNDS.minX;
    const spanZ = VALLEY_WORLD_BOUNDS.maxZ - VALLEY_WORLD_BOUNDS.minZ;
    const u = (wx - VALLEY_WORLD_BOUNDS.minX) / spanX;
    const v = (wz - VALLEY_WORLD_BOUNDS.minZ) / spanZ;
    return {
      x: padX + u * (W - padX * 2),
      y: padY + v * (H - padY * 2),
    };
  };

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let last = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 60) return;
      last = now;

      const tel = telemetryRef.current;
      ctx.clearRect(0, 0, W, H);

      // Topographic gradient: alpine snow north -> deep emerald Kathmandu Valley south
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, '#172936');
      bg.addColorStop(0.22, '#233b4a');
      bg.addColorStop(0.36, '#143326');
      bg.addColorStop(1.0, '#0a1f16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle latitude grid lines
      ctx.strokeStyle = 'rgba(243,203,104,0.08)';
      ctx.lineWidth = 1;
      for (let gz = -400; gz <= 200; gz += 100) {
        const p = worldToPx(0, gz);
        ctx.beginPath();
        ctx.moveTo(16, p.y);
        ctx.lineTo(W - 16, p.y);
        ctx.stroke();
      }
      for (let gx = -200; gx <= 200; gx += 100) {
        const p = worldToPx(gx, 0);
        ctx.beginPath();
        ctx.moveTo(p.x, 16);
        ctx.lineTo(p.x, H - 16);
        ctx.stroke();
      }

      // Snow ridge band indicator across the Himalayan pass
      const passTop = worldToPx(0, -335).y;
      const passBot = worldToPx(0, -245).y;
      const ridgeGrad = ctx.createLinearGradient(0, passTop, 0, passBot);
      ridgeGrad.addColorStop(0, 'rgba(226,240,255,0.16)');
      ridgeGrad.addColorStop(0.5, 'rgba(226,240,255,0.28)');
      ridgeGrad.addColorStop(1, 'rgba(226,240,255,0.0)');
      ctx.fillStyle = ridgeGrad;
      ctx.fillRect(0, passTop, W, passBot - passTop);

      // Bagmati river
      if (riverPath.length > 1) {
        ctx.strokeStyle = 'rgba(66,184,232,0.82)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        riverPath.forEach((p, idx) => {
          const m = worldToPx(p.x, p.z);
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.stroke();
      }

      // All paved roads (main valley road + Himalayan Pass road + Patan Bazaar spur)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const path of roadPaths) {
        if (path.length < 2) continue;
        ctx.strokeStyle = 'rgba(24,28,32,0.8)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        path.forEach((p, idx) => {
          const m = worldToPx(p.x, p.z);
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.stroke();

        ctx.strokeStyle = 'rgba(243,219,163,0.92)';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        path.forEach((p, idx) => {
          const m = worldToPx(p.x, p.z);
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Zone labels
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(219,238,255,0.75)';
      ctx.fillText('BEYOND THE HIMALAYAS', W * 0.5, worldToPx(0, -422).y);
      ctx.fillText('HIMALAYAN PASS RIDGE', W * 0.5, worldToPx(0, -318).y);
      ctx.fillStyle = 'rgba(255,232,163,0.65)';
      ctx.fillText('PATAN BAZAAR', worldToPx(150, 4).x, worldToPx(150, -38).y);
      ctx.fillText('KATHMANDU VALLEY', W * 0.5, worldToPx(0, 125).y);

      // Clickable waypoint markers with non-overlapping smart label layout
      const usedLabelYs: { x: number; y: number }[] = [];
      for (const wp of waypoints) {
        const m = worldToPx(wp.x, wp.z);
        const isNear = tel.nearbyWaypoint?.id === wp.id;
        ctx.fillStyle = isNear ? '#fff7cf' : wp.accent;
        ctx.beginPath();
        ctx.arc(m.x, m.y, isNear ? 6.5 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#06150e';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Only draw label if it doesn't crowd an already-placed label (always show hovered/nearby or major landmarks)
        const tooClose = usedLabelYs.some((u) => Math.abs(u.y - m.y) < 14 && Math.abs(u.x - m.x) < 120);
        if (!tooClose || isNear) {
          usedLabelYs.push({ x: m.x, y: m.y });
          ctx.fillStyle = '#f8fafc';
          ctx.font = '600 10px system-ui, -apple-system, sans-serif';
          ctx.textAlign = m.x > W * 0.56 ? 'right' : 'left';
          const tx = m.x > W * 0.56 ? m.x - 9 : m.x + 9;
          ctx.fillText(wp.label, tx, m.y + 3.5);
        }
      }

      // Live player arrow + view cone
      const pl = worldToPx(tel.x, tel.z);
      const dirAngle = -tel.yaw - Math.PI * 0.5;
      ctx.fillStyle = 'rgba(243,203,104,0.28)';
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.arc(pl.x, pl.y, 26, dirAngle - 0.42, dirAngle + 0.42);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(-tel.yaw);
      ctx.fillStyle = '#ffe8a3';
      ctx.strokeStyle = '#06150d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.8, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5.8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Compass N
      ctx.fillStyle = '#ffe8a3';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N', W * 0.5, 18);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [open, telemetryRef, waypoints, roadPaths, riverPath]);

  if (!open) return null;

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    let hit: ValleyWaypoint | null = null;
    let bestD = 22;
    for (const wp of waypoints) {
      const m = worldToPx(wp.x, wp.z);
      const d = Math.hypot(m.x - mx, m.y - my);
      if (d < bestD) {
        bestD = d;
        hit = wp;
      }
    }
    if (hit) {
      onSelectWaypoint(hit);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Full Valley Map"
    >
      <div
        className="relative w-full max-w-[560px] rounded-2xl border border-[#f3cb68]/50 bg-[#07160f]/95 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#f3cb68]">
              Kathmandu Valley &amp; Himalayas
            </p>
            <p className="text-xs text-white/70">Click any marker to fast travel · Press M or Esc to close</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-2.5 sm:p-3 flex justify-center">
          <canvas
            ref={canvasRef}
            onClick={handleClick}
            className="w-full max-w-[520px] max-h-[72svh] aspect-[520/620] rounded-xl border border-white/10 cursor-pointer block"
          />
        </div>
      </div>
    </div>
  );
}
