'use client';

import { useEffect, useRef } from 'react';
import type { ValleyTelemetry, ValleyWaypoint } from './valleyTypes';

interface ValleyMinimapProps {
  telemetryRef: React.MutableRefObject<ValleyTelemetry>;
  waypoints: ValleyWaypoint[];
  roadPath: { x: number; z: number }[];
  extraRoads?: { x: number; z: number }[][];
  riverPath: { x: number; z: number }[];
  onSelectWaypoint: (wp: ValleyWaypoint) => void;
  onOpenFullMap?: () => void;
}

export default function ValleyMinimap({
  telemetryRef,
  waypoints,
  roadPath,
  extraRoads = [],
  riverPath,
  onSelectWaypoint,
  onOpenFullMap,
}: ValleyMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const worldToMap = (wx: number, wz: number, px: number, pz: number, size: number) => {
    const scale = size / 145; // shows ~145m across
    return {
      x: size * 0.5 + (wx - px) * scale,
      y: size * 0.5 + (wz - pz) * scale,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;
    const size = 152;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 45) return; // ~22fps smooth, negligible CPU
      lastDraw = now;

      const tel = telemetryRef.current;
      const cx = size * 0.5;
      const cy = size * 0.5;

      ctx.clearRect(0, 0, size, size);

      // Circular radar clip
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
      ctx.clip();

      // Rich topographic dark emerald background
      const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cx);
      bg.addColorStop(0, '#133022');
      bg.addColorStop(1, '#07140e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Subtle range rings & grid crosshairs
      ctx.strokeStyle = 'rgba(243,203,104,0.12)';
      ctx.lineWidth = 1;
      for (const r of [26, 52, 74]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, size);
      ctx.moveTo(0, cy);
      ctx.lineTo(size, cy);
      ctx.stroke();

      // Bagmati river
      if (riverPath.length > 1) {
        ctx.strokeStyle = 'rgba(66,184,232,0.85)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        riverPath.forEach((p, idx) => {
          const m = worldToMap(p.x, p.z, tel.x, tel.z, size);
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.stroke();
      }

      // Paved valley road + Himalayan pass & bazaar spur roads
      const allRoads = extraRoads.length > 0 ? [roadPath, ...extraRoads] : [roadPath];
      for (const path of allRoads) {
        if (path.length <= 1) continue;
        ctx.strokeStyle = 'rgba(226,214,185,0.78)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        path.forEach((p, idx) => {
          const m = worldToMap(p.x, p.z, tel.x, tel.z, size);
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.stroke();
      }

      // Waypoint markers
      for (const wp of waypoints) {
        const m = worldToMap(wp.x, wp.z, tel.x, tel.z, size);
        if (m.x < -8 || m.x > size + 8 || m.y < -8 || m.y > size + 8) continue;
        const isNear = tel.nearbyWaypoint?.id === wp.id;
        ctx.fillStyle = isNear ? '#fff3b8' : wp.accent;
        ctx.beginPath();
        ctx.arc(m.x, m.y, isNear ? 4.8 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#06150e';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Player view-direction cone (yaw=0 faces -Z / up on minimap)
      const dirAngle = -tel.yaw - Math.PI * 0.5;
      ctx.fillStyle = 'rgba(243,203,104,0.22)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 24, dirAngle - 0.42, dirAngle + 0.42);
      ctx.closePath();
      ctx.fill();

      // Player arrow
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-tel.yaw);
      ctx.fillStyle = '#ffe8a3';
      ctx.strokeStyle = '#0b1e14';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.6, 5);
      ctx.lineTo(0, 2.4);
      ctx.lineTo(-4.6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Crisp brass radar rim + North indicator
      ctx.strokeStyle = 'rgba(243,203,104,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffe8a3';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N', cx, 13);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [telemetryRef, waypoints, roadPath, extraRoads, riverPath]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 152;
    const my = ((e.clientY - rect.top) / rect.height) * 152;
    const tel = telemetryRef.current;

    let hit: ValleyWaypoint | null = null;
    let bestD = 12;
    for (const wp of waypoints) {
      const m = worldToMap(wp.x, wp.z, tel.x, tel.z, 152);
      const d = Math.hypot(m.x - mx, m.y - my);
      if (d < bestD) {
        bestD = d;
        hit = wp;
      }
    }
    if (hit) onSelectWaypoint(hit);
    else onOpenFullMap?.();
  };

  return (
    <div className="relative rounded-full p-0.5 bg-black/50 backdrop-blur-md shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        className="w-[136px] h-[136px] sm:w-[152px] sm:h-[152px] rounded-full cursor-pointer block"
        title="Click to open full map (M) or click a gold marker to fast travel"
      />
    </div>
  );
}
